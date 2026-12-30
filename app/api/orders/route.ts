import { NextResponse } from "next/server";
import { createAdminClient, createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  DEFAULT_STORE_SETTINGS,
  getEffectivePrice,
  parseStoreSettings,
} from "@/lib/constants";
import type {
  Coupon,
  Order,
  OrderItem,
  PaymentMethod,
  PaymentStatus,
  Product,
} from "@/types/database";

const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;
const VALID_PAYMENT_METHODS: PaymentMethod[] = ["cod", "bkash", "nagad", "rocket"];

interface OrderItemInput {
  product_id: string;
  product_name?: string;
  product_image?: string | null;
  unit_price?: number;
  quantity: number;
  selected_variants?: Record<string, string>;
}

interface CreateOrderPayload {
  customer_name?: unknown;
  customer_phone?: unknown;
  customer_email?: unknown;
  division?: unknown;
  district?: unknown;
  upazila?: unknown;
  detailed_address?: unknown;
  payment_method?: unknown;
  sender_number?: unknown;
  trx_id?: unknown;
  coupon_code?: unknown;
  notes?: unknown;
  items?: unknown;
}

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `MS-${year}-${suffix}`;
}

function normalizePhone(phone: string): string {
  const cleaned = phone.replace(/[\s-]/g, "");
  if (cleaned.startsWith("+880")) {
    return `0${cleaned.slice(4)}`;
  }
  if (cleaned.startsWith("880")) {
    return `0${cleaned.slice(3)}`;
  }
  return cleaned;
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ orders: [] as Order[] });
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("orders")
      .select("*, items:order_items(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ orders: (data ?? []) as Order[] });
  } catch {
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured. Please connect your database." },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as CreateOrderPayload;

    const customerName =
      typeof body.customer_name === "string" ? body.customer_name.trim() : "";
    const customerPhone =
      typeof body.customer_phone === "string" ? normalizePhone(body.customer_phone.trim()) : "";
    const customerEmail =
      typeof body.customer_email === "string" && body.customer_email.trim()
        ? body.customer_email.trim()
        : null;
    const division = typeof body.division === "string" ? body.division.trim() : "";
    const district = typeof body.district === "string" ? body.district.trim() : "";
    const upazila = typeof body.upazila === "string" ? body.upazila.trim() : "";
    const detailedAddress =
      typeof body.detailed_address === "string" ? body.detailed_address.trim() : "";
    const notes =
      typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null;
    const couponCodeRaw =
      typeof body.coupon_code === "string" && body.coupon_code.trim()
        ? body.coupon_code.trim().toUpperCase()
        : null;

    const paymentMethod =
      typeof body.payment_method === "string" &&
      VALID_PAYMENT_METHODS.includes(body.payment_method as PaymentMethod)
        ? (body.payment_method as PaymentMethod)
        : null;

    const senderNumber =
      typeof body.sender_number === "string" && body.sender_number.trim()
        ? normalizePhone(body.sender_number.trim())
        : null;
    const trxId =
      typeof body.trx_id === "string" && body.trx_id.trim()
        ? body.trx_id.trim().toUpperCase()
        : null;

    if (!customerName || customerName.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    if (!BD_PHONE_REGEX.test(customerPhone)) {
      return NextResponse.json(
        { error: "Please enter a valid 11-digit Bangladesh phone number (01XXXXXXXXX)." },
        { status: 400 }
      );
    }
    if (!division || !district || !upazila || !detailedAddress) {
      return NextResponse.json(
        { error: "Please complete your full Bangladesh delivery address." },
        { status: 400 }
      );
    }
    if (!paymentMethod) {
      return NextResponse.json({ error: "Please select a valid payment method." }, { status: 400 });
    }

    const isMobileBanking = paymentMethod !== "cod";
    if (isMobileBanking) {
      if (!senderNumber || !BD_PHONE_REGEX.test(senderNumber)) {
        return NextResponse.json(
          { error: "Please enter a valid 11-digit sender mobile number (01XXXXXXXXX)." },
          { status: 400 }
        );
      }
      if (!trxId || trxId.length < 4) {
        return NextResponse.json(
          { error: "Please enter a valid Transaction ID (TrxID)." },
          { status: 400 }
        );
      }
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    const parsedItems: OrderItemInput[] = [];
    for (const raw of body.items) {
      if (!raw || typeof raw !== "object") continue;
      const itemObj = raw as Record<string, unknown>;
      const productId = typeof itemObj.product_id === "string" ? itemObj.product_id : "";
      const qty = typeof itemObj.quantity === "number" ? Math.floor(itemObj.quantity) : 0;
      if (!productId || qty < 1) continue;

      const variants: Record<string, string> = {};
      if (itemObj.selected_variants && typeof itemObj.selected_variants === "object") {
        for (const [k, v] of Object.entries(itemObj.selected_variants as Record<string, unknown>)) {
          if (typeof v === "string") {
            variants[k] = v;
          }
        }
      }

      parsedItems.push({
        product_id: productId,
        product_name: typeof itemObj.product_name === "string" ? itemObj.product_name : undefined,
        product_image: typeof itemObj.product_image === "string" ? itemObj.product_image : null,
        unit_price: typeof itemObj.unit_price === "number" ? itemObj.unit_price : undefined,
        quantity: qty,
        selected_variants: variants,
      });
    }

    if (parsedItems.length === 0) {
      return NextResponse.json({ error: "No valid order items provided." }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Fetch live product records to ensure authoritative prices & stock
    const productIds = Array.from(new Set(parsedItems.map((i) => i.product_id)));
    const { data: dbProducts, error: productsError } = await supabase
      .from("products")
      .select("*")
      .in("id", productIds);

    if (productsError) {
      return NextResponse.json(
        { error: "Unable to verify product availability." },
        { status: 500 }
      );
    }

    const productMap = new Map<string, Product>();
    for (const prod of (dbProducts ?? []) as Product[]) {
      productMap.set(prod.id, prod);
    }

    const resolvedItems: Array<{
      product_id: string;
      product_name: string;
      product_image: string | null;
      unit_price: number;
      quantity: number;
      selected_variants: Record<string, string>;
      line_total: number;
      current_stock: number;
      current_sold_count: number;
    }> = [];

    let subtotal = 0;

    for (const item of parsedItems) {
      const dbProd = productMap.get(item.product_id);
      if (!dbProd) {
        return NextResponse.json(
          { error: `Product "${item.product_name ?? item.product_id}" is no longer available.` },
          { status: 400 }
        );
      }
      if (dbProd.stock < item.quantity) {
        return NextResponse.json(
          {
            error: `Insufficient stock for "${dbProd.name}". Only ${dbProd.stock} left in stock.`,
          },
          { status: 400 }
        );
      }

      const unitPrice = getEffectivePrice(dbProd.price, dbProd.discount_price);
      const lineTotal = unitPrice * item.quantity;
      subtotal += lineTotal;

      resolvedItems.push({
        product_id: dbProd.id,
        product_name: dbProd.name,
        product_image: dbProd.images?.[0] ?? item.product_image ?? null,
        unit_price: unitPrice,
        quantity: item.quantity,
        selected_variants: item.selected_variants ?? {},
        line_total: lineTotal,
        current_stock: dbProd.stock,
        current_sold_count: dbProd.sold_count ?? 0,
      });
    }

    // Load store settings for delivery fee calculation
    const { data: settingsRows } = await supabase
      .from("store_settings")
      .select("key, value")
      .eq("is_public", true);

    const settings = settingsRows
      ? parseStoreSettings(settingsRows as Array<{ key: string; value: string }>)
      : DEFAULT_STORE_SETTINGS;

    const isInsideDhaka = division === "Dhaka" && district === "Dhaka";
    const baseDeliveryFee = isInsideDhaka
      ? settings.delivery_fee_inside_dhaka
      : settings.delivery_fee_outside_dhaka;
    const deliveryFee = subtotal >= settings.free_delivery_threshold ? 0 : baseDeliveryFee;

    // Validate coupon if provided
    let discountAmount = 0;
    let appliedCoupon: Coupon | null = null;

    if (couponCodeRaw) {
      const { data: couponRow } = await supabase
        .from("coupons")
        .select("*")
        .ilike("code", couponCodeRaw)
        .maybeSingle();

      if (couponRow) {
        const coupon = couponRow as Coupon;
        const notExpired =
          !coupon.expires_at || new Date(coupon.expires_at).getTime() > Date.now();
        const underLimit =
          coupon.usage_limit === null || coupon.used_count < coupon.usage_limit;

        if (coupon.is_active && notExpired && underLimit && subtotal >= coupon.min_order_amount) {
          appliedCoupon = coupon;
          if (coupon.discount_type === "percentage") {
            discountAmount = Math.round((subtotal * coupon.discount_value) / 100);
            if (
              coupon.max_discount_amount !== null &&
              discountAmount > coupon.max_discount_amount
            ) {
              discountAmount = coupon.max_discount_amount;
            }
          } else {
            discountAmount = Math.round(coupon.discount_value);
          }
          discountAmount = Math.min(Math.max(0, discountAmount), subtotal);
        }
      }
    }

    const totalAmount = Math.max(0, subtotal + deliveryFee - discountAmount);
    const paymentStatus: PaymentStatus = isMobileBanking ? "pending_verification" : "unpaid";
    const orderNumber = generateOrderNumber();

    const { data: createdOrder, error: orderError } = await supabase
      .from("orders")
      .insert({
        order_number: orderNumber,
        user_id: user?.id ?? null,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail ?? user?.email ?? null,
        division,
        district,
        upazila,
        detailed_address: detailedAddress,
        subtotal,
        delivery_fee: deliveryFee,
        discount_amount: discountAmount,
        total_amount: totalAmount,
        coupon_code: appliedCoupon?.code ?? null,
        payment_method: paymentMethod,
        sender_number: isMobileBanking ? senderNumber : null,
        trx_id: isMobileBanking ? trxId : null,
        payment_status: paymentStatus,
        order_status: "pending",
        notes,
      })
      .select("*")
      .single();

    if (orderError || !createdOrder) {
      return NextResponse.json(
        { error: orderError?.message ?? "Failed to create order." },
        { status: 500 }
      );
    }

    const orderRecord = createdOrder as Order;

    const orderItemsToInsert = resolvedItems.map((item) => ({
      order_id: orderRecord.id,
      product_id: item.product_id,
      product_name: item.product_name,
      product_image: item.product_image,
      unit_price: item.unit_price,
      quantity: item.quantity,
      selected_variants: item.selected_variants,
      line_total: item.line_total,
    }));

    const { data: insertedItems, error: itemsError } = await supabase
      .from("order_items")
      .insert(orderItemsToInsert)
      .select("*");

    if (itemsError) {
      return NextResponse.json(
        { error: "Order created but failed to save order items." },
        { status: 500 }
      );
    }

    // Use admin client for privileged stock/coupon updates when service role key is configured
    const writeClient = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
      ? createAdminClient()
      : supabase;

    // Increment coupon used_count
    if (appliedCoupon) {
      await writeClient
        .from("coupons")
        .update({ used_count: appliedCoupon.used_count + 1 })
        .eq("id", appliedCoupon.id);
    }

    // Decrement product stock & increment sold_count
    for (const item of resolvedItems) {
      const nextStock = Math.max(0, item.current_stock - item.quantity);
      const nextSold = item.current_sold_count + item.quantity;
      await writeClient
        .from("products")
        .update({ stock: nextStock, sold_count: nextSold })
        .eq("id", item.product_id);
    }

    // Clear authenticated user's cart_items in DB
    if (user) {
      await supabase.from("cart_items").delete().eq("user_id", user.id);
    }

    const fullOrder: Order = {
      ...orderRecord,
      items: (insertedItems ?? []) as OrderItem[],
    };

    return NextResponse.json({ order: fullOrder }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to process order." }, { status: 500 });
  }
}
