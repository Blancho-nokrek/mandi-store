import { NextResponse } from "next/server";
import { createAdminClient, createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  DEFAULT_STORE_SETTINGS,
  getEffectivePrice,
  parseStoreSettings,
} from "@/lib/constants";
import { FALLBACK_COUPONS, FALLBACK_PRODUCTS } from "@/lib/fallback-data";
import type {
  Coupon,
  Order,
  OrderItem,
  PaymentMethod,
  PaymentStatus,
  Product,
} from "@/types/database";

const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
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
      return NextResponse.json({ orders: [] as Order[] });
    }

    return NextResponse.json({ orders: (data ?? []) as Order[] });
  } catch {
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(request: Request) {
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

    const supabaseConfigured = isSupabaseConfigured();
    const supabase = supabaseConfigured ? await createClient() : null;
    const adminClient = supabaseConfigured ? createAdminClient() : null;
    const user = supabase
      ? (await supabase.auth.getUser()).data.user
      : null;

    // Resolve products from DB (only querying valid UUIDs) + FALLBACK_PRODUCTS fallback
    const productMap = new Map<string, Product>();
    for (const fp of FALLBACK_PRODUCTS) {
      productMap.set(fp.id, fp);
    }

    const uuidProductIds = Array.from(
      new Set(parsedItems.map((i) => i.product_id).filter((id) => UUID_REGEX.test(id)))
    );

    if (supabase && uuidProductIds.length > 0) {
      const { data: dbProducts } = await supabase
        .from("products")
        .select("*")
        .in("id", uuidProductIds);
      for (const prod of (dbProducts ?? []) as Product[]) {
        productMap.set(prod.id, prod);
      }
    }

    const resolvedItems: Array<{
      db_product_id: string | null;
      is_db_uuid: boolean;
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
      const prod = productMap.get(item.product_id);
      if (!prod) {
        return NextResponse.json(
          { error: `Product "${item.product_name ?? item.product_id}" is no longer available.` },
          { status: 400 }
        );
      }
      if (prod.stock < item.quantity) {
        return NextResponse.json(
          {
            error: `Insufficient stock for "${prod.name}". Only ${prod.stock} left in stock.`,
          },
          { status: 400 }
        );
      }

      const unitPrice = getEffectivePrice(prod.price, prod.discount_price);
      const lineTotal = unitPrice * item.quantity;
      subtotal += lineTotal;

      const isUuid = UUID_REGEX.test(prod.id);
      resolvedItems.push({
        db_product_id: isUuid ? prod.id : null,
        is_db_uuid: isUuid,
        product_name: prod.name,
        product_image: prod.images?.[0] ?? item.product_image ?? null,
        unit_price: unitPrice,
        quantity: item.quantity,
        selected_variants: item.selected_variants ?? {},
        line_total: lineTotal,
        current_stock: prod.stock,
        current_sold_count: prod.sold_count ?? 0,
      });
    }

    // Load store settings for delivery fee calculation
    let settings = DEFAULT_STORE_SETTINGS;
    if (supabase) {
      const { data: settingsRows } = await supabase
        .from("store_settings")
        .select("key, value")
        .eq("is_public", true);
      if (settingsRows && settingsRows.length > 0) {
        settings = parseStoreSettings(
          settingsRows as Array<{ key: string; value: string }>
        );
      }
    }

    const isInsideDhaka = division === "Dhaka" && district === "Dhaka";
    const baseDeliveryFee = isInsideDhaka
      ? settings.delivery_fee_inside_dhaka
      : settings.delivery_fee_outside_dhaka;
    const deliveryFee = subtotal >= settings.free_delivery_threshold ? 0 : baseDeliveryFee;

    // Validate coupon if provided (with FALLBACK_COUPONS fallback)
    let discountAmount = 0;
    let appliedCoupon: Coupon | null = null;
    let appliedCouponFromDb = false;

    if (couponCodeRaw) {
      if (supabase) {
        const [couponRes, countRes] = await Promise.all([
          supabase.from("coupons").select("*").ilike("code", couponCodeRaw).maybeSingle(),
          supabase.from("coupons").select("id", { count: "exact", head: true }),
        ]);

        if (!couponRes.error && couponRes.data) {
          appliedCoupon = couponRes.data as Coupon;
          appliedCouponFromDb = true;
        } else if (countRes.error || (countRes.count ?? 0) === 0) {
          appliedCoupon =
            FALLBACK_COUPONS.find((c) => c.code.toUpperCase() === couponCodeRaw) ?? null;
        }
      } else {
        appliedCoupon =
          FALLBACK_COUPONS.find((c) => c.code.toUpperCase() === couponCodeRaw) ?? null;
      }

      if (appliedCoupon) {
        const notExpired =
          !appliedCoupon.expires_at ||
          new Date(appliedCoupon.expires_at).getTime() > Date.now();
        const underLimit =
          appliedCoupon.usage_limit === null ||
          appliedCoupon.used_count < appliedCoupon.usage_limit;

        if (
          appliedCoupon.is_active &&
          notExpired &&
          underLimit &&
          subtotal >= appliedCoupon.min_order_amount
        ) {
          if (appliedCoupon.discount_type === "percentage") {
            discountAmount = Math.round(
              (subtotal * appliedCoupon.discount_value) / 100
            );
            if (
              appliedCoupon.max_discount_amount !== null &&
              discountAmount > appliedCoupon.max_discount_amount
            ) {
              discountAmount = appliedCoupon.max_discount_amount;
            }
          } else {
            discountAmount = Math.round(appliedCoupon.discount_value);
          }
          discountAmount = Math.min(Math.max(0, discountAmount), subtotal);
        } else {
          appliedCoupon = null;
        }
      }
    }

    const totalAmount = Math.max(0, subtotal + deliveryFee - discountAmount);
    const paymentStatus: PaymentStatus = isMobileBanking
      ? "pending_verification"
      : "unpaid";
    const orderNumber = generateOrderNumber();
    const orderId = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    const orderPayload: Order = {
      id: orderId,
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
      created_at: nowIso,
    };

    const orderItemsToInsert: OrderItem[] = resolvedItems.map((item) => ({
      id: crypto.randomUUID(),
      order_id: orderId,
      product_id: item.db_product_id,
      product_name: item.product_name,
      product_image: item.product_image,
      unit_price: item.unit_price,
      quantity: item.quantity,
      selected_variants: item.selected_variants,
      line_total: item.line_total,
    }));

    if (supabase) {
      const writeClient = adminClient ?? supabase;

      // Insert order WITHOUT .select("*") so anonymous guest checkout succeeds without needing a public SELECT RLS policy on orders
      const { error: orderError } = await writeClient.from("orders").insert({
        id: orderPayload.id,
        order_number: orderPayload.order_number,
        user_id: orderPayload.user_id,
        customer_name: orderPayload.customer_name,
        customer_phone: orderPayload.customer_phone,
        customer_email: orderPayload.customer_email,
        division: orderPayload.division,
        district: orderPayload.district,
        upazila: orderPayload.upazila,
        detailed_address: orderPayload.detailed_address,
        subtotal: orderPayload.subtotal,
        delivery_fee: orderPayload.delivery_fee,
        discount_amount: orderPayload.discount_amount,
        total_amount: orderPayload.total_amount,
        coupon_code: orderPayload.coupon_code,
        payment_method: orderPayload.payment_method,
        sender_number: orderPayload.sender_number,
        trx_id: orderPayload.trx_id,
        payment_status: orderPayload.payment_status,
        order_status: orderPayload.order_status,
        notes: orderPayload.notes,
      });

      if (!orderError) {
        await writeClient.from("order_items").insert(orderItemsToInsert);

        if (adminClient) {
          if (appliedCoupon && appliedCouponFromDb) {
            await adminClient
              .from("coupons")
              .update({ used_count: appliedCoupon.used_count + 1 })
              .eq("id", appliedCoupon.id);
          }

          for (const item of resolvedItems) {
            if (!item.is_db_uuid || !item.db_product_id) continue;
            const nextStock = Math.max(0, item.current_stock - item.quantity);
            const nextSold = item.current_sold_count + item.quantity;
            await adminClient
              .from("products")
              .update({ stock: nextStock, sold_count: nextSold })
              .eq("id", item.db_product_id);
          }
        }

        if (user) {
          await supabase.from("cart_items").delete().eq("user_id", user.id);
        }
      } else {
        const errMsg = orderError.message.toLowerCase();
        const isUnmigratedTable =
          errMsg.includes("does not exist") ||
          errMsg.includes("schema cache") ||
          orderError.code === "42P01" ||
          orderError.code === "PGRST205";

        if (!isUnmigratedTable) {
          return NextResponse.json(
            { error: orderError.message || "Failed to create order." },
            { status: 500 }
          );
        }
      }
    }

    const fullOrder: Order = {
      ...orderPayload,
      items: orderItemsToInsert,
    };

    return NextResponse.json({ order: fullOrder }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to process order." }, { status: 500 });
  }
}
