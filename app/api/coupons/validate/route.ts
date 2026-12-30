import { NextResponse } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { formatBDT } from "@/lib/constants";
import type { Coupon } from "@/types/database";

interface ValidateCouponPayload {
  code?: unknown;
  subtotal?: unknown;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ValidateCouponPayload;
    const rawCode = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const subtotal = typeof body.subtotal === "number" && Number.isFinite(body.subtotal)
      ? Math.max(0, body.subtotal)
      : 0;

    if (!rawCode) {
      return NextResponse.json(
        {
          valid: false,
          discount_amount: 0,
          coupon: null,
          message: "Please enter a coupon code.",
        },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        {
          valid: false,
          discount_amount: 0,
          coupon: null,
          message: "Coupon service is unavailable until Supabase is configured.",
        },
        { status: 503 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("coupons")
      .select("*")
      .ilike("code", rawCode)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({
        valid: false,
        discount_amount: 0,
        coupon: null,
        message: "Invalid coupon code. Please check and try again.",
      });
    }

    const coupon = data as Coupon;

    if (!coupon.is_active) {
      return NextResponse.json({
        valid: false,
        discount_amount: 0,
        coupon: null,
        message: "This coupon is no longer active.",
      });
    }

    if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({
        valid: false,
        discount_amount: 0,
        coupon: null,
        message: "This coupon has expired.",
      });
    }

    if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
      return NextResponse.json({
        valid: false,
        discount_amount: 0,
        coupon: null,
        message: "This coupon has reached its maximum usage limit.",
      });
    }

    if (subtotal < coupon.min_order_amount) {
      return NextResponse.json({
        valid: false,
        discount_amount: 0,
        coupon: null,
        message: `Minimum order amount of ${formatBDT(coupon.min_order_amount)} required for ${coupon.code}.`,
      });
    }

    let discountAmount = 0;
    if (coupon.discount_type === "percentage") {
      discountAmount = Math.round((subtotal * coupon.discount_value) / 100);
      if (coupon.max_discount_amount !== null && discountAmount > coupon.max_discount_amount) {
        discountAmount = coupon.max_discount_amount;
      }
    } else {
      discountAmount = Math.round(coupon.discount_value);
    }

    discountAmount = Math.min(Math.max(0, discountAmount), subtotal);

    return NextResponse.json({
      valid: true,
      discount_amount: discountAmount,
      coupon,
      message: `Coupon ${coupon.code} applied! You save ${formatBDT(discountAmount)}.`,
    });
  } catch {
    return NextResponse.json(
      {
        valid: false,
        discount_amount: 0,
        coupon: null,
        message: "Could not validate coupon. Please try again.",
      },
      { status: 500 }
    );
  }
}
