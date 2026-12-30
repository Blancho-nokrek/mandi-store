import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import {
  DEFAULT_STORE_SETTINGS,
  isAdminRole,
  isSuperAdminEmail,
} from "@/lib/constants";
import {
  FALLBACK_BANNERS,
  FALLBACK_CATEGORIES,
  FALLBACK_COUPONS,
  FALLBACK_PRODUCTS,
} from "@/lib/fallback-data";
import type { Category, Profile, SettingCategory } from "@/types/database";

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const profile = profileData as Pick<Profile, "role"> | null;
  if (!isAdminRole(profile?.role, user.email)) {
    return NextResponse.json(
      { error: "Forbidden: Admin access required" },
      { status: 403 }
    );
  }

  const db = createAdminClient() ?? supabase;

  // 0. Ensure current admin's profile row exists
  if (user.email) {
    await db.from("profiles").upsert(
      {
        id: user.id,
        email: user.email,
        role: isSuperAdminEmail(user.email)
          ? "super_admin"
          : profile?.role ?? "admin",
      },
      { onConflict: "id" }
    );
  }

  // 1. Seed Store Settings
  const settingsRows: Array<{
    key: string;
    value: string;
    category: SettingCategory;
    label: string;
    is_public: boolean;
  }> = [
    {
      key: "bkash_number",
      value: DEFAULT_STORE_SETTINGS.bkash_number,
      category: "payment",
      label: "bKash Merchant / Personal Number",
      is_public: true,
    },
    {
      key: "nagad_number",
      value: DEFAULT_STORE_SETTINGS.nagad_number,
      category: "payment",
      label: "Nagad Merchant / Personal Number",
      is_public: true,
    },
    {
      key: "rocket_number",
      value: DEFAULT_STORE_SETTINGS.rocket_number,
      category: "payment",
      label: "Rocket DBBL Number",
      is_public: true,
    },
    {
      key: "delivery_fee_inside_dhaka",
      value: String(DEFAULT_STORE_SETTINGS.delivery_fee_inside_dhaka),
      category: "delivery",
      label: "Inside Dhaka Delivery Fee (BDT)",
      is_public: true,
    },
    {
      key: "delivery_fee_outside_dhaka",
      value: String(DEFAULT_STORE_SETTINGS.delivery_fee_outside_dhaka),
      category: "delivery",
      label: "Outside Dhaka Delivery Fee (BDT)",
      is_public: true,
    },
    {
      key: "free_delivery_threshold",
      value: String(DEFAULT_STORE_SETTINGS.free_delivery_threshold),
      category: "delivery",
      label: "Free Delivery Minimum Order (BDT)",
      is_public: true,
    },
    {
      key: "whatsapp_number",
      value: DEFAULT_STORE_SETTINGS.whatsapp_number,
      category: "support",
      label: "WhatsApp Support Number",
      is_public: true,
    },
    {
      key: "support_phone",
      value: DEFAULT_STORE_SETTINGS.support_phone,
      category: "support",
      label: "Customer Support Phone",
      is_public: true,
    },
    {
      key: "support_email",
      value: DEFAULT_STORE_SETTINGS.support_email,
      category: "support",
      label: "Customer Support Email",
      is_public: true,
    },
    {
      key: "facebook_url",
      value: DEFAULT_STORE_SETTINGS.facebook_url,
      category: "general",
      label: "Official Facebook Page",
      is_public: true,
    },
    {
      key: "store_address",
      value: DEFAULT_STORE_SETTINGS.store_address,
      category: "general",
      label: "Store Head Office Address",
      is_public: true,
    },
  ];

  const { error: settingsErr } = await db
    .from("store_settings")
    .upsert(settingsRows, { onConflict: "key" });

  if (settingsErr) {
    return NextResponse.json(
      {
        error: `Database schema not ready (${settingsErr.message}). Please run supabase/schema.sql in Supabase SQL Editor first.`,
      },
      { status: 500 }
    );
  }

  // 2. Seed Categories
  const categoryPayloads = FALLBACK_CATEGORIES.map((c) => ({
    name: c.name,
    slug: c.slug,
    description: c.description,
    icon: c.icon,
    image_url: c.image_url,
    sort_order: c.sort_order,
    is_active: true,
  }));

  const { data: seededCats, error: catsErr } = await db
    .from("categories")
    .upsert(categoryPayloads, { onConflict: "slug" })
    .select("id, slug");

  if (catsErr) {
    return NextResponse.json({ error: catsErr.message }, { status: 500 });
  }

  const slugToCategoryId = new Map<string, string>();
  for (const row of (seededCats ?? []) as Array<Pick<Category, "id" | "slug">>) {
    slugToCategoryId.set(row.slug, row.id);
  }

  // 3. Seed Coupons
  const couponPayloads = FALLBACK_COUPONS.map((c) => ({
    code: c.code,
    description: c.description,
    discount_type: c.discount_type,
    discount_value: c.discount_value,
    min_order_amount: c.min_order_amount,
    max_discount_amount: c.max_discount_amount,
    usage_limit: c.usage_limit,
    is_active: true,
  }));
  await db.from("coupons").upsert(couponPayloads, { onConflict: "code" });

  // 4. Seed Banners (if none exist yet)
  const { count: bannerCount } = await db
    .from("banners")
    .select("id", { count: "exact", head: true });
  if ((bannerCount ?? 0) === 0) {
    await db.from("banners").insert(
      FALLBACK_BANNERS.map((b) => ({
        title: b.title,
        subtitle: b.subtitle,
        badge_text: b.badge_text,
        image_url: b.image_url,
        link_url: b.link_url,
        button_text: b.button_text,
        bg_color: b.bg_color,
        sort_order: b.sort_order,
        is_active: true,
      }))
    );
  }

  // 5. Seed 12 Products
  const productPayloads = FALLBACK_PRODUCTS.map((p) => {
    const catSlug = p.category?.slug ?? "";
    return {
      category_id: slugToCategoryId.get(catSlug) ?? null,
      name: p.name,
      slug: p.slug,
      short_description: p.short_description,
      description: p.description,
      sku: p.sku,
      brand: p.brand,
      price: p.price,
      discount_price: p.discount_price,
      stock: p.stock,
      images: p.images,
      variants: p.variants,
      is_flash_sale: p.is_flash_sale,
      flash_sale_ends_at: p.flash_sale_ends_at,
      is_featured: p.is_featured,
      is_active: true,
      rating_avg: p.rating_avg,
      rating_count: p.rating_count,
      sold_count: p.sold_count,
    };
  });

  const { error: prodErr } = await db
    .from("products")
    .upsert(productPayloads, { onConflict: "slug" });

  if (prodErr) {
    return NextResponse.json({ error: prodErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    message:
      "Seeded 10 categories, 4 banners, 3 promo coupons (MANDI10, SKY200, WELCOME150), store settings, and 12 BDT products.",
  });
}
