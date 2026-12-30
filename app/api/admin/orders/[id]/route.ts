import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { isAdminRole } from "@/lib/constants";
import type { OrderStatus, PaymentStatus, Profile } from "@/types/database";

const VALID_ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

const VALID_PAYMENT_STATUSES: PaymentStatus[] = [
  "unpaid",
  "pending_verification",
  "verified",
  "failed",
  "refunded",
];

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

  return { supabase, db: createAdminClient() ?? supabase };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdmin();
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const { data, error } = await auth.db
    .from("orders")
    .select("*, items:order_items(*)")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({ order: data });
}

interface OrderUpdatePayload {
  order_status?: OrderStatus;
  payment_status?: PaymentStatus;
  notes?: string | null;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdmin();
  if ("error" in auth) return auth.error;

  const { id } = await context.params;

  let body: OrderUpdatePayload;
  try {
    body = (await request.json()) as OrderUpdatePayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const updateData: Record<string, string | null> = {};

  if (body.order_status !== undefined) {
    if (!VALID_ORDER_STATUSES.includes(body.order_status)) {
      return NextResponse.json(
        { error: "Invalid order_status value" },
        { status: 400 }
      );
    }
    updateData.order_status = body.order_status;
  }

  if (body.payment_status !== undefined) {
    if (!VALID_PAYMENT_STATUSES.includes(body.payment_status)) {
      return NextResponse.json(
        { error: "Invalid payment_status value" },
        { status: 400 }
      );
    }
    updateData.payment_status = body.payment_status;
  }

  if (body.notes !== undefined) {
    updateData.notes = body.notes;
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json(
      { error: "No valid fields provided to update" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.db
    .from("orders")
    .update(updateData)
    .eq("id", id)
    .select("*, items:order_items(*)")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ order: data });
}
