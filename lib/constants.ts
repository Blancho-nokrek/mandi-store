import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  StoreSettingsMap,
  UserRole,
} from "@/types/database";

export const SITE_NAME = "Mandi Store";
export const SITE_TAGLINE = "Bangladesh's Trusted Sky-Fast Online Marketplace";
export const SITE_DESCRIPTION =
  "Shop electronics, fashion, groceries, home essentials, and flash deals at Mandi Store Bangladesh with Cash on Delivery, bKash, Nagad, and Rocket.";

export const CURRENCY_CODE = "BDT";
export const CURRENCY_SYMBOL = "৳";

export const SUPER_ADMIN_EMAIL = "blanchonokreksk@gmail.com";

export const THEME_COLORS = {
  skyPrimary: "#0EA5E9",
  skyDark: "#0284C7",
  skySoft: "#E0F2FE",
  pageBg: "#F1F5F9",
  cardSurface: "#FFFFFF",
  cardBorder: "#E2E8F0",
  flashAccent: "#F97316",
  textPrimary: "#0F172A",
  textSecondary: "#475569",
} as const;

export const DEFAULT_STORE_SETTINGS: StoreSettingsMap = {
  bkash_number: "01700-000001",
  nagad_number: "01700-000002",
  rocket_number: "01700-000003",
  delivery_fee_inside_dhaka: 70,
  delivery_fee_outside_dhaka: 130,
  free_delivery_threshold: 2500,
  whatsapp_number: "+8801700000000",
  support_phone: "+880 9612-000111",
  support_email: "support@mandistore.com.bd",
  facebook_url: "https://facebook.com/mandistorebd",
  store_address: "House 24, Road 11, Banani, Dhaka-1213, Bangladesh",
};

export const BANGLADESH_DIVISIONS = [
  "Dhaka",
  "Chattogram",
  "Rajshahi",
  "Khulna",
  "Barishal",
  "Sylhet",
  "Rangpur",
  "Mymensingh",
] as const;

export const DISTRICTS_BY_DIVISION: Record<string, string[]> = {
  Dhaka: [
    "Dhaka",
    "Gazipur",
    "Narayanganj",
    "Tangail",
    "Narsingdi",
    "Manikganj",
    "Munshiganj",
    "Faridpur",
    "Kishoreganj",
  ],
  Chattogram: [
    "Chattogram",
    "Cox's Bazar",
    "Cumilla",
    "Noakhali",
    "Feni",
    "Brahmanbaria",
    "Chandpur",
    "Rangamati",
  ],
  Rajshahi: [
    "Rajshahi",
    "Bogura",
    "Pabna",
    "Sirajganj",
    "Naogaon",
    "Natore",
    "Chapainawabganj",
  ],
  Khulna: [
    "Khulna",
    "Jashore",
    "Kushtia",
    "Satkhira",
    "Bagerhat",
    "Jhenaidah",
  ],
  Barishal: ["Barishal", "Patuakhali", "Bhola", "Pirojpur", "Jhalokati"],
  Sylhet: ["Sylhet", "Moulvibazar", "Habiganj", "Sunamganj"],
  Rangpur: ["Rangpur", "Dinajpur", "Gaibandha", "Kurigram", "Nilphamari"],
  Mymensingh: ["Mymensingh", "Jamalpur", "Netrokona", "Sherpur"],
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: "Cash on Delivery (COD)",
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  pending_verification: "Pending Verification",
  verified: "Verified",
  failed: "Failed",
  refunded: "Refunded",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const ORDER_STATUS_STEPS: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
];

export const CART_STORAGE_KEY = "mandi_store_guest_cart_v1";

export function formatBDT(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${CURRENCY_SYMBOL}${safeAmount.toLocaleString("en-BD")}`;
}

export function calculateDiscountPercent(
  price: number,
  discountPrice: number | null | undefined
): number {
  if (!discountPrice || discountPrice >= price || price <= 0) return 0;
  return Math.round(((price - discountPrice) / price) * 100);
}

export function getEffectivePrice(
  price: number,
  discountPrice: number | null | undefined
): number {
  if (discountPrice !== null && discountPrice !== undefined && discountPrice > 0 && discountPrice < price) {
    return discountPrice;
  }
  return price;
}

export function isSuperAdminEmail(email?: string | null): boolean {
  return (email ?? "").trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
}

export function isAdminRole(role?: UserRole | string | null, email?: string | null): boolean {
  if (isSuperAdminEmail(email)) return true;
  return role === "admin" || role === "super_admin";
}

export function parseStoreSettings(
  rows: Array<{ key: string; value: string }> | null | undefined
): StoreSettingsMap {
  const map: Record<string, string> = {};
  for (const row of rows ?? []) {
    map[row.key] = row.value;
  }
  return {
    bkash_number: map.bkash_number || DEFAULT_STORE_SETTINGS.bkash_number,
    nagad_number: map.nagad_number || DEFAULT_STORE_SETTINGS.nagad_number,
    rocket_number: map.rocket_number || DEFAULT_STORE_SETTINGS.rocket_number,
    delivery_fee_inside_dhaka:
      Number(map.delivery_fee_inside_dhaka) || DEFAULT_STORE_SETTINGS.delivery_fee_inside_dhaka,
    delivery_fee_outside_dhaka:
      Number(map.delivery_fee_outside_dhaka) || DEFAULT_STORE_SETTINGS.delivery_fee_outside_dhaka,
    free_delivery_threshold:
      Number(map.free_delivery_threshold) || DEFAULT_STORE_SETTINGS.free_delivery_threshold,
    whatsapp_number: map.whatsapp_number || DEFAULT_STORE_SETTINGS.whatsapp_number,
    support_phone: map.support_phone || DEFAULT_STORE_SETTINGS.support_phone,
    support_email: map.support_email || DEFAULT_STORE_SETTINGS.support_email,
    facebook_url: map.facebook_url || DEFAULT_STORE_SETTINGS.facebook_url,
    store_address: map.store_address || DEFAULT_STORE_SETTINGS.store_address,
  };
}
