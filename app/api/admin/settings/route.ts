import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { isAdminRole, parseStoreSettings } from "@/lib/constants";
import type { Profile, SettingCategory, StoreSettingsMap } from "@/types/database";

const SETTING_META: Record<
  keyof StoreSettingsMap,
  { category: SettingCategory; label: string; is_public: boolean }
> = {
  bkash_number: {
    category: "payment",
    label: "bKash Merchant / Personal Number",
    is_public: true,
  },
  nagad_number: {
    category: "payment",
    label: "Nagad Merchant / Personal Number",
    is_public: true,
  },
  rocket_number: {
    category: "payment",
    label: "Rocket Account Number",
    is_public: true,
  },
  delivery_fee_inside_dhaka: {
    category: "delivery",
    label: "Delivery Fee Inside Dhaka (BDT)",
    is_public: true,
  },
  delivery_fee_outside_dhaka: {
    category: "delivery",
    label: "Delivery Fee Outside Dhaka (BDT)",
    is_public: true,
  },
  free_delivery_threshold: {
    category: "delivery",
    label: "Free Delivery Threshold (BDT)",
    is_public: true,
  },
  whatsapp_number: {
    category: "support",
    label: "WhatsApp Support Number",
    is_public: true,
  },
  support_phone: {
    category: "support",
    label: "Customer Support Phone",
    is_public: true,
  },
  support_email: {
    category: "support",
    label: "Customer Support Email",
    is_public: true,
  },
  facebook_url: {
    category: "general",
    label: "Facebook Page URL",
    is_public: true,
  },
  store_address: {
    category: "general",
    label: "Store Address",
    is_public: true,
  },
};

async function verifyAdmin() {
  if (!isSupabaseConfigured()) {
    return { error: NextResponse.json({ error: "Supabase not configured" }, { status: 503 }) };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const profile = profileData as Pick<Profile, "role"> | null;

  if (!isAdminRole(profile?.role, user.email)) {
    return { error: NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 }) };
  }

  return { db: createAdminClient() ?? supabase };
}

export async function GET() {
  const auth = await verifyAdmin();
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.db
    .from("store_settings")
    .select("key, value");

  if (error) {
    const settings = parseStoreSettings(null);
    return NextResponse.json({ settings });
  }

  const settings = parseStoreSettings(
    data as Array<{ key: string; value: string }> | null
  );
  return NextResponse.json({ settings });
}

export async function PUT(request: Request) {
  const auth = await verifyAdmin();
  if ("error" in auth) return auth.error;

  let body: Partial<StoreSettingsMap>;
  try {
    body = (await request.json()) as Partial<StoreSettingsMap>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const keys = Object.keys(SETTING_META) as Array<keyof StoreSettingsMap>;
  const rowsToUpsert: Array<{
    key: string;
    value: string;
    category: SettingCategory;
    label: string;
    is_public: boolean;
  }> = [];

  for (const key of keys) {
    const rawValue = body[key];
    if (rawValue !== undefined && rawValue !== null) {
      const meta = SETTING_META[key];
      rowsToUpsert.push({
        key,
        value: String(rawValue).trim(),
        category: meta.category,
        label: meta.label,
        is_public: meta.is_public,
      });
    }
  }

  if (rowsToUpsert.length === 0) {
    return NextResponse.json(
      { error: "No valid settings provided" },
      { status: 400 }
    );
  }

  const { error } = await auth.db
    .from("store_settings")
    .upsert(rowsToUpsert, { onConflict: "key" });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: updatedRows } = await auth.db
    .from("store_settings")
    .select("key, value");

  const settings = parseStoreSettings(
    updatedRows as Array<{ key: string; value: string }> | null
  );
  return NextResponse.json({ settings });
}
