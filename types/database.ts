export type UserRole = "customer" | "vendor" | "admin" | "super_admin";

export type PaymentMethod = "cod" | "bkash" | "nagad" | "rocket";

export type PaymentStatus =
  | "unpaid"
  | "pending_verification"
  | "verified"
  | "failed"
  | "refunded";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export type DiscountType = "percentage" | "fixed";

export type SettingCategory = "payment" | "delivery" | "support" | "general";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at?: string;
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  full_name: string;
  phone: string;
  division: string;
  district: string;
  upazila: string;
  detailed_address: string;
  is_default: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  image_url: string | null;
  parent_id: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface ProductVariantOption {
  label: string;
  value: string;
  hex?: string;
  price_delta?: number;
  stock?: number;
}

export interface ProductVariant {
  name: string;
  options: ProductVariantOption[];
}

export interface Product {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  short_description: string | null;
  sku: string | null;
  brand: string | null;
  price: number;
  discount_price: number | null;
  stock: number;
  images: string[];
  variants: ProductVariant[];
  is_flash_sale: boolean;
  flash_sale_ends_at: string | null;
  is_featured: boolean;
  is_active: boolean;
  rating_avg: number;
  rating_count: number;
  sold_count: number;
  created_at: string;
  updated_at?: string;
  category?: Category | null;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string | null;
  badge_text: string | null;
  image_url: string;
  link_url: string | null;
  button_text: string | null;
  bg_color: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discount_type: DiscountType;
  discount_value: number;
  min_order_amount: number;
  max_discount_amount: number | null;
  usage_limit: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CartItem {
  id: string;
  user_id?: string;
  product_id: string;
  quantity: number;
  selected_variants: Record<string, string>;
  created_at?: string;
  product?: Product;
}

export interface WishlistItem {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  product?: Product;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  product_image: string | null;
  unit_price: number;
  quantity: number;
  selected_variants: Record<string, string>;
  line_total: number;
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  division: string;
  district: string;
  upazila: string;
  detailed_address: string;
  subtotal: number;
  delivery_fee: number;
  discount_amount: number;
  total_amount: number;
  coupon_code: string | null;
  payment_method: PaymentMethod;
  sender_number: string | null;
  trx_id: string | null;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  notes: string | null;
  created_at: string;
  updated_at?: string;
  items?: OrderItem[];
}

export interface Review {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  title: string | null;
  comment: string | null;
  is_verified_purchase: boolean;
  created_at: string;
  profile?: Pick<Profile, "full_name" | "avatar_url"> | null;
}

export interface StoreSetting {
  id: string;
  key: string;
  value: string;
  category: SettingCategory;
  label: string | null;
  is_public: boolean;
  updated_at: string;
}

export interface StoreSettingsMap {
  bkash_number: string;
  nagad_number: string;
  rocket_number: string;
  delivery_fee_inside_dhaka: number;
  delivery_fee_outside_dhaka: number;
  free_delivery_threshold: number;
  whatsapp_number: string;
  support_phone: string;
  support_email: string;
  facebook_url: string;
  store_address: string;
}
