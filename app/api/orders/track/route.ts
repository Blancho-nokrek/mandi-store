import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import type { Order, OrderItem } from "@/types/database";

const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, "");
  if (cleaned.startsWith("+880")) return `0${cleaned.slice(4)}`;
  if (cleaned.startsWith("880")) return `0${cleaned.slice(3)}`;
  return cleaned;
}

interface TrackOrderPayload {
  order_number?: unknown;
  phone?: unknown;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Order tracking requires Supabase connection." },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as TrackOrderPayload;
    const orderNumber =
      typeof body.order_number === "string"
        ? body.order_number.trim().toUpperCase()
        : "";
    const phone =
      typeof body.phone === "string"
        ? normalizePhone(body.phone.trim())
        : "";

    if (!orderNumber) {
      return NextResponse.json(
        { error: "Please enter your Order Number (e.g. MS-2026-XXXXXX)." },
        { status: 400 }
      );
    }

    if (!BD_PHONE_REGEX.test(phone)) {
      return NextResponse.json(
        { error: "Please enter the 11-digit phone number used when placing the order (01XXXXXXXXX)." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const adminClient = createAdminClient();

    if (adminClient) {
      const { data, error } = await adminClient
        .from("orders")
        .select("*, items:order_items(*)")
        .ilike("order_number", orderNumber)
        .eq("customer_phone", phone)
        .maybeSingle();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      if (!data) {
        return NextResponse.json(
          { error: "No order found matching that Order Number and Phone Number." },
          { status: 404 }
        );
      }

      return NextResponse.json({ order: data as Order });
    }

    // Try SECURITY DEFINER RPC first (works for guests too when service_role key isn't set)
    const { data: rpcData, error: rpcError } = await supabase.rpc(
      "track_order_public",
      {
        p_order_number: orderNumber,
        p_phone: phone,
      }
    );

    if (!rpcError && rpcData) {
      return NextResponse.json({ order: rpcData as Order });
    }

    // Fallback for signed-in users querying their own orders via RLS
    const { data: ownOrder } = await supabase
      .from("orders")
      .select("*, items:order_items(*)")
      .ilike("order_number", orderNumber)
      .eq("customer_phone", phone)
      .maybeSingle();

    if (ownOrder) {
      return NextResponse.json({
        order: {
          ...(ownOrder as Order),
          items: ((ownOrder as Order).items ?? []) as OrderItem[],
        },
      });
    }

    return NextResponse.json(
      { error: "No order found matching that Order Number and Phone Number." },
      { status: 404 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to track order right now. Please try again." },
      { status: 500 }
    );
  }
}
