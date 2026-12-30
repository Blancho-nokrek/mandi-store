import type { Banner, Category, Coupon, Product, Review } from "@/types/database";

export const FALLBACK_IMAGE_DATA_URL =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
      <rect width="600" height="600" fill="#E0F2FE"/>
      <rect x="210" y="210" width="180" height="140" rx="18" fill="#0EA5E9" fill-opacity="0.18"/>
      <circle cx="265" cy="260" r="18" fill="#0EA5E9"/>
      <path d="M225 330l45-48 34 34 26-26 45 40H225z" fill="#0284C7"/>
      <text x="300" y="395" text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" font-weight="700" fill="#0284C7">Mandi Store</text>
    </svg>`
  );

export function getSafeImageUrl(
  images: string[] | null | undefined,
  index = 0
): string {
  if (!images || images.length === 0) return FALLBACK_IMAGE_DATA_URL;
  const candidate = images[index] ?? images[0];
  if (!candidate || candidate.trim().length === 0) {
    return FALLBACK_IMAGE_DATA_URL;
  }
  return candidate;
}

const nowIso = new Date().toISOString();
const flashEndIso = new Date(Date.now() + 1000 * 60 * 60 * 8).toISOString();

export const FALLBACK_CATEGORIES: Category[] = [
  {
    id: "cat-electronics",
    name: "Electronics & Gadgets",
    slug: "electronics-gadgets",
    description: "Smartwatches, earbuds, power banks, speakers & daily tech.",
    icon: "Headphones",
    image_url:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80",
    parent_id: null,
    sort_order: 1,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "cat-mobiles",
    name: "Mobiles & Tablets",
    slug: "mobiles-tablets",
    description: "Official smartphones, tablets, chargers & mobile accessories.",
    icon: "Smartphone",
    image_url:
      "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=600&q=80",
    parent_id: null,
    sort_order: 2,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "cat-mens-fashion",
    name: "Men's Fashion",
    slug: "mens-fashion",
    description: "Panjabis, cotton shirts, sneakers, denim & everyday wear.",
    icon: "Shirt",
    image_url:
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=80",
    parent_id: null,
    sort_order: 3,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "cat-womens-fashion",
    name: "Women's Fashion",
    slug: "womens-fashion",
    description: "Kurtis, sarees, handbags, modest wear & festive collections.",
    icon: "ShoppingBag",
    image_url:
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=600&q=80",
    parent_id: null,
    sort_order: 4,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "cat-home-living",
    name: "Home & Living",
    slug: "home-living",
    description: "Kitchen appliances, bedding, lighting & home organizers.",
    icon: "Home",
    image_url:
      "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=600&q=80",
    parent_id: null,
    sort_order: 5,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "cat-groceries",
    name: "Groceries & Essentials",
    slug: "groceries-essentials",
    description: "Premium rice, pure honey, mustard oil, tea & daily pantry.",
    icon: "ShoppingBasket",
    image_url:
      "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80",
    parent_id: null,
    sort_order: 6,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "cat-beauty",
    name: "Beauty & Skincare",
    slug: "beauty-skincare",
    description: "Sunscreens, serums, cleansers & authentic personal care.",
    icon: "Sparkles",
    image_url:
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80",
    parent_id: null,
    sort_order: 7,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "cat-watches",
    name: "Watches & Accessories",
    slug: "watches-accessories",
    description: "Classic analog watches, leather wallets & sunglasses.",
    icon: "Watch",
    image_url:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80",
    parent_id: null,
    sort_order: 8,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "cat-sports",
    name: "Sports & Outdoors",
    slug: "sports-outdoors",
    description: "Fitness gear, badminton rackets, backpacks & bottles.",
    icon: "Dumbbell",
    image_url:
      "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=600&q=80",
    parent_id: null,
    sort_order: 9,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "cat-computers",
    name: "Computing & Gaming",
    slug: "computing-gaming",
    description: "Mechanical keyboards, mice, SSDs & work-from-home gear.",
    icon: "Laptop",
    image_url:
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80",
    parent_id: null,
    sort_order: 10,
    is_active: true,
    created_at: nowIso,
  },
];

const categoryById = new Map<string, Category>(
  FALLBACK_CATEGORIES.map((c) => [c.id, c])
);

export const FALLBACK_BANNERS: Banner[] = [
  {
    id: "banner-1",
    title: "Sky-High Flash Deals Up to 55% Off",
    subtitle:
      "Authentic gadgets, fashion & home essentials delivered across all 64 districts of Bangladesh.",
    badge_text: "MEGA FLASH SALE",
    image_url:
      "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=1400&q=80",
    link_url: "/products?flash=true",
    button_text: "Shop Flash Deals",
    bg_color: "#0EA5E9",
    sort_order: 1,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "banner-2",
    title: "Next-Gen Audio & Smart Wearables",
    subtitle:
      "Official warranty earbuds, AMOLED smartwatches & fast power banks with Cash on Delivery.",
    badge_text: "MANDI MALL",
    image_url:
      "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1400&q=80",
    link_url: "/category/electronics-gadgets",
    button_text: "Explore Tech",
    bg_color: "#0284C7",
    sort_order: 2,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "banner-3",
    title: "Free Delivery on Orders Over ৳2,500",
    subtitle:
      "Pay seamlessly via Cash on Delivery, bKash, Nagad, or Rocket with instant confirmation.",
    badge_text: "FREE SHIPPING",
    image_url:
      "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1400&q=80",
    link_url: "/products?freeDelivery=true",
    button_text: "Claim Free Delivery",
    bg_color: "#0369A1",
    sort_order: 3,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "banner-4",
    title: "Upgrade Your Kitchen & Home Living",
    subtitle:
      "Air fryers, electric kettles & premium cotton bedding at unbeatable Dhaka warehouse prices.",
    badge_text: "HOME FEST",
    image_url:
      "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1400&q=80",
    link_url: "/category/home-living",
    button_text: "Shop Home & Living",
    bg_color: "#0EA5E9",
    sort_order: 4,
    is_active: true,
    created_at: nowIso,
  },
];

export const FALLBACK_PRODUCTS: Product[] = [
  {
    id: "prod-1",
    category_id: "cat-electronics",
    name: "Mandi Pro ANC Wireless Earbuds with 40H Battery",
    slug: "mandi-pro-anc-wireless-earbuds",
    short_description:
      "Active Noise Cancellation, Bluetooth 5.3, IPX5 water resistant & Type-C fast charge.",
    description:
      "Experience crystal-clear audio with Mandi Pro ANC Wireless Earbuds. Engineered for Dhaka commutes and work calls, featuring 42dB hybrid Active Noise Cancellation, quad-mic ENC for clear voice calls, and up to 40 hours of total playback with the compact charging case. Includes 1-year official Mandi Store replacement warranty.",
    sku: "MS-AUD-101",
    brand: "SoundCore BD",
    price: 3490,
    discount_price: 1890,
    stock: 42,
    images: [
      "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1572569511254-d8f925fe2cbb?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Color",
        options: [
          { label: "Sky Mist", value: "Sky Mist", hex: "#0EA5E9" },
          { label: "Midnight Black", value: "Midnight Black", hex: "#0F172A" },
          { label: "Pearl White", value: "Pearl White", hex: "#F8FAFC" },
        ],
      },
    ],
    is_flash_sale: true,
    flash_sale_ends_at: flashEndIso,
    is_featured: true,
    is_active: true,
    rating_avg: 4.8,
    rating_count: 214,
    sold_count: 680,
    created_at: nowIso,
    category: categoryById.get("cat-electronics") ?? null,
  },
  {
    id: "prod-2",
    category_id: "cat-watches",
    name: "Apex AMOLED Bluetooth Calling Smartwatch (IP68)",
    slug: "apex-amoled-bluetooth-calling-smartwatch",
    short_description:
      "1.43-inch Always-On AMOLED display, Bluetooth calling, SpO2 & 10-day battery.",
    description:
      "Stay connected from your wrist with the Apex AMOLED Smartwatch. Features a vibrant 60Hz AMOLED panel, metallic bezel, 100+ sports modes, heart-rate and sleep monitoring, and crisp Bluetooth calling directly from the watch.",
    sku: "MS-WTC-204",
    brand: "Apex Gear",
    price: 5500,
    discount_price: 3250,
    stock: 28,
    images: [
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Color",
        options: [
          { label: "Titanium Silver", value: "Titanium Silver", hex: "#CBD5E1" },
          { label: "Obsidian Black", value: "Obsidian Black", hex: "#1E293B" },
          { label: "Ocean Blue", value: "Ocean Blue", hex: "#0284C7" },
        ],
      },
      {
        name: "Strap",
        options: [
          { label: "Silicone Sport", value: "Silicone Sport" },
          { label: "Magnetic Steel", value: "Magnetic Steel", price_delta: 350 },
        ],
      },
    ],
    is_flash_sale: true,
    flash_sale_ends_at: flashEndIso,
    is_featured: true,
    is_active: true,
    rating_avg: 4.7,
    rating_count: 156,
    sold_count: 490,
    created_at: nowIso,
    category: categoryById.get("cat-watches") ?? null,
  },
  {
    id: "prod-3",
    category_id: "cat-mens-fashion",
    name: "Premium Egyptian Cotton Slim-Fit Casual Shirt",
    slug: "premium-egyptian-cotton-slim-fit-shirt",
    short_description:
      "Breathable 100% export-quality cotton tailored for Bangladesh weather.",
    description:
      "Crafted from ultra-soft 100% export-grade cotton, this slim-fit casual shirt keeps you cool and sharp from office meetings to evening hangouts. Pre-washed for zero shrinkage and finished with reinforced collar stays.",
    sku: "MS-MEN-301",
    brand: "Dhaka Loom",
    price: 1650,
    discount_price: 990,
    stock: 64,
    images: [
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Color",
        options: [
          { label: "Sky Blue", value: "Sky Blue", hex: "#38BDF8" },
          { label: "Classic White", value: "Classic White", hex: "#FFFFFF" },
          { label: "Navy", value: "Navy", hex: "#1E3A8A" },
        ],
      },
      {
        name: "Size",
        options: [
          { label: "M", value: "M" },
          { label: "L", value: "L" },
          { label: "XL", value: "XL" },
          { label: "XXL", value: "XXL" },
        ],
      },
    ],
    is_flash_sale: true,
    flash_sale_ends_at: flashEndIso,
    is_featured: true,
    is_active: true,
    rating_avg: 4.6,
    rating_count: 98,
    sold_count: 420,
    created_at: nowIso,
    category: categoryById.get("cat-mens-fashion") ?? null,
  },
  {
    id: "prod-4",
    category_id: "cat-home-living",
    name: "SkyChef 5.5L Digital Touch Air Fryer (1500W)",
    slug: "skychef-5-5l-digital-touch-air-fryer",
    short_description:
      "Cook crispy snacks with 85% less oil, 8 preset modes & non-stick detachable basket.",
    description:
      "Make healthier samosas, grilled chicken, and french fries in minutes with the SkyChef 5.5L Digital Air Fryer. Features rapid 360-degree hot air circulation, precise temperature control up to 200°C, and dishwasher-safe non-stick basket.",
    sku: "MS-HOM-402",
    brand: "SkyChef",
    price: 8900,
    discount_price: 5990,
    stock: 19,
    images: [
      "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Capacity",
        options: [
          { label: "5.5 Litre", value: "5.5L" },
          { label: "7.0 Litre Family", value: "7.0L", price_delta: 1200 },
        ],
      },
    ],
    is_flash_sale: true,
    flash_sale_ends_at: flashEndIso,
    is_featured: true,
    is_active: true,
    rating_avg: 4.9,
    rating_count: 132,
    sold_count: 310,
    created_at: nowIso,
    category: categoryById.get("cat-home-living") ?? null,
  },
  {
    id: "prod-5",
    category_id: "cat-electronics",
    name: "VoltMax 20000mAh 65W PD Fast Charging Power Bank",
    slug: "voltmax-20000mah-65w-pd-power-bank",
    short_description:
      "Charges laptops & smartphones rapidly with LED percentage display and dual USB-C.",
    description:
      "Never run out of power during load-shedding or travel. The VoltMax 20000mAh power bank delivers 65W Power Delivery fast charging for MacBooks, Windows laptops, and all Android/iOS smartphones with multi-layer surge protection.",
    sku: "MS-ELC-509",
    brand: "VoltMax",
    price: 3800,
    discount_price: 2490,
    stock: 35,
    images: [
      "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Color",
        options: [
          { label: "Graphite", value: "Graphite", hex: "#334155" },
          { label: "Arctic Blue", value: "Arctic Blue", hex: "#0EA5E9" },
        ],
      },
    ],
    is_flash_sale: true,
    flash_sale_ends_at: flashEndIso,
    is_featured: true,
    is_active: true,
    rating_avg: 4.8,
    rating_count: 187,
    sold_count: 540,
    created_at: nowIso,
    category: categoryById.get("cat-electronics") ?? null,
  },
  {
    id: "prod-6",
    category_id: "cat-womens-fashion",
    name: "Signature Structured Leather Tote & Crossbody Bag",
    slug: "signature-structured-leather-tote-bag",
    short_description:
      "Elegant vegan leather handbag with gold hardware, laptop compartment & detachable strap.",
    description:
      "Designed for university, office, and weekend outings. This structured tote fits a 14-inch laptop, wallet, cosmetics, and umbrella neatly with 3 interior zippered pockets and water-resistant lining.",
    sku: "MS-WMN-612",
    brand: "Aarong Style",
    price: 2950,
    discount_price: 1750,
    stock: 23,
    images: [
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Color",
        options: [
          { label: "Caramel Tan", value: "Caramel Tan", hex: "#B45309" },
          { label: "Jet Black", value: "Jet Black", hex: "#0F172A" },
          { label: "Powder Blue", value: "Powder Blue", hex: "#7DD3FC" },
        ],
      },
    ],
    is_flash_sale: true,
    flash_sale_ends_at: flashEndIso,
    is_featured: true,
    is_active: true,
    rating_avg: 4.7,
    rating_count: 89,
    sold_count: 275,
    created_at: nowIso,
    category: categoryById.get("cat-womens-fashion") ?? null,
  },
  {
    id: "prod-7",
    category_id: "cat-mobiles",
    name: "NovaPhone X12 5G (8GB/256GB) Official BD Warranty",
    slug: "novaphone-x12-5g-8gb-256gb",
    short_description:
      "120Hz AMOLED display, 108MP OIS camera, 5000mAh battery with 67W turbo charger in box.",
    description:
      "Meet the NovaPhone X12 5G — built for smooth gaming, ultra-clear night photography, and all-day battery endurance. Comes BTRC approved with 12-month official Bangladesh service warranty.",
    sku: "MS-MOB-701",
    brand: "NovaTech",
    price: 32990,
    discount_price: 28990,
    stock: 14,
    images: [
      "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Color",
        options: [
          { label: "Sky Glacier", value: "Sky Glacier", hex: "#38BDF8" },
          { label: "Phantom Black", value: "Phantom Black", hex: "#0F172A" },
        ],
      },
      {
        name: "Storage",
        options: [
          { label: "8GB / 128GB", value: "8/128GB" },
          { label: "8GB / 256GB", value: "8/256GB", price_delta: 2500 },
        ],
      },
    ],
    is_flash_sale: false,
    flash_sale_ends_at: null,
    is_featured: true,
    is_active: true,
    rating_avg: 4.9,
    rating_count: 74,
    sold_count: 195,
    created_at: nowIso,
    category: categoryById.get("cat-mobiles") ?? null,
  },
  {
    id: "prod-8",
    category_id: "cat-groceries",
    name: "Sundarbans Pure Raw Forest Honey (1 Kg Glass Jar)",
    slug: "sundarbans-pure-raw-forest-honey-1kg",
    short_description:
      "100% lab-tested unprocessed Khalisha flower honey harvested directly from Sundarbans.",
    description:
      "Collected sustainably from deep inside the Sundarbans mangrove forest, this raw honey is free from added sugar, heat processing, or preservatives. Sealed in a food-grade glass jar for maximum freshness.",
    sku: "MS-GRC-805",
    brand: "Bangla Harvest",
    price: 1250,
    discount_price: 980,
    stock: 90,
    images: [
      "https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1471943311424-646960669fbc?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Weight",
        options: [
          { label: "500g Jar", value: "500g" },
          { label: "1 Kg Jar", value: "1kg", price_delta: 450 },
        ],
      },
    ],
    is_flash_sale: false,
    flash_sale_ends_at: null,
    is_featured: true,
    is_active: true,
    rating_avg: 4.9,
    rating_count: 263,
    sold_count: 890,
    created_at: nowIso,
    category: categoryById.get("cat-groceries") ?? null,
  },
  {
    id: "prod-9",
    category_id: "cat-beauty",
    name: "HydraGlow SPF 50+ PA++++ Invisible Gel Sunscreen",
    slug: "hydraglow-spf50-invisible-gel-sunscreen",
    short_description:
      "Zero white cast, non-greasy Korean-formula UV protection ideal for humid weather.",
    description:
      "Formulated with hyaluronic acid and niacinamide, HydraGlow Gel Sunscreen absorbs instantly without leaving oiliness or white cast—perfect for Bangladesh's sunny and humid climate.",
    sku: "MS-BTY-902",
    brand: "DermaCare",
    price: 1150,
    discount_price: 850,
    stock: 76,
    images: [
      "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Pack Size",
        options: [
          { label: "50ml Tube", value: "50ml" },
          { label: "Combo Pack (2 x 50ml)", value: "100ml", price_delta: 750 },
        ],
      },
    ],
    is_flash_sale: false,
    flash_sale_ends_at: null,
    is_featured: true,
    is_active: true,
    rating_avg: 4.8,
    rating_count: 145,
    sold_count: 610,
    created_at: nowIso,
    category: categoryById.get("cat-beauty") ?? null,
  },
  {
    id: "prod-10",
    category_id: "cat-computers",
    name: "KeyCraft 75% Wireless Mechanical Keyboard (Hot-Swap)",
    slug: "keycraft-75-wireless-mechanical-keyboard",
    short_description:
      "Tri-mode Bluetooth/2.4GHz/USB-C, gasket mount, PBT keycaps & customizable RGB.",
    description:
      "Elevate your coding and gaming desk with the KeyCraft 75% mechanical keyboard. Pre-lubed tactile switches, sound-dampening foam layers, and a 4000mAh battery deliver a premium typing experience.",
    sku: "MS-CMP-1001",
    brand: "KeyCraft",
    price: 6200,
    discount_price: 4750,
    stock: 17,
    images: [
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Switch Type",
        options: [
          { label: "Linear Red", value: "Linear Red" },
          { label: "Tactile Brown", value: "Tactile Brown" },
        ],
      },
    ],
    is_flash_sale: false,
    flash_sale_ends_at: null,
    is_featured: true,
    is_active: true,
    rating_avg: 4.9,
    rating_count: 68,
    sold_count: 230,
    created_at: nowIso,
    category: categoryById.get("cat-computers") ?? null,
  },
  {
    id: "prod-11",
    category_id: "cat-sports",
    name: "AeroStride Ultra-Light Running & Walking Sneakers",
    slug: "aerostride-ultra-light-running-sneakers",
    short_description:
      "Breathable engineered mesh upper with memory-foam cushioned sole for daily wear.",
    description:
      "Walk, jog, or commute effortlessly in AeroStride sneakers. High-rebound EVA midsole absorbs impact while the anti-slip rubber outsole gives confident grip on wet city roads.",
    sku: "MS-SPT-1104",
    brand: "StrideBD",
    price: 3200,
    discount_price: 2190,
    stock: 48,
    images: [
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Color",
        options: [
          { label: "Crimson Red", value: "Crimson Red", hex: "#EF4444" },
          { label: "Sky White", value: "Sky White", hex: "#38BDF8" },
          { label: "Stealth Black", value: "Stealth Black", hex: "#0F172A" },
        ],
      },
      {
        name: "Size (EU)",
        options: [
          { label: "40", value: "40" },
          { label: "41", value: "41" },
          { label: "42", value: "42" },
          { label: "43", value: "43" },
          { label: "44", value: "44" },
        ],
      },
    ],
    is_flash_sale: false,
    flash_sale_ends_at: null,
    is_featured: true,
    is_active: true,
    rating_avg: 4.6,
    rating_count: 112,
    sold_count: 370,
    created_at: nowIso,
    category: categoryById.get("cat-sports") ?? null,
  },
  {
    id: "prod-12",
    category_id: "cat-home-living",
    name: "Nordic Ceramic Pour-Over Coffee & Tea Kettle Set",
    slug: "nordic-ceramic-coffee-tea-kettle-set",
    short_description:
      "Hand-glazed minimalist ceramic teapot with 4 matching cups and bamboo tray.",
    description:
      "Bring calm elegance to your tea time with our Nordic Ceramic Tea Set. Lead-free, microwave-safe stoneware designed to retain warmth and elevate any dining table.",
    sku: "MS-HOM-1208",
    brand: "Casa Bangla",
    price: 2600,
    discount_price: 1850,
    stock: 31,
    images: [
      "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=800&q=80",
    ],
    variants: [
      {
        name: "Finish",
        options: [
          { label: "Matte Sky", value: "Matte Sky", hex: "#7DD3FC" },
          { label: "Warm Cream", value: "Warm Cream", hex: "#FEF3C7" },
        ],
      },
    ],
    is_flash_sale: false,
    flash_sale_ends_at: null,
    is_featured: true,
    is_active: true,
    rating_avg: 4.7,
    rating_count: 54,
    sold_count: 180,
    created_at: nowIso,
    category: categoryById.get("cat-home-living") ?? null,
  },
];

export const FALLBACK_REVIEWS: Review[] = [
  {
    id: "rev-1",
    product_id: "prod-1",
    user_id: "user-demo-1",
    rating: 5,
    title: "Super fast delivery in Dhaka!",
    comment:
      "Ordered in the morning via bKash and received it the very next day. Sound quality and bass are genuinely impressive for this price.",
    is_verified_purchase: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
    profile: { full_name: "Tanvir Ahmed", avatar_url: null },
  },
  {
    id: "rev-2",
    product_id: "prod-1",
    user_id: "user-demo-2",
    rating: 5,
    title: "Authentic product & neat packaging",
    comment:
      "Packaging was sealed and intact. ANC works really well on bus rides. Highly recommend Mandi Store!",
    is_verified_purchase: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 8).toISOString(),
    profile: { full_name: "Nusrat Jahan", avatar_url: null },
  },
  {
    id: "rev-3",
    product_id: "prod-1",
    user_id: "user-demo-3",
    rating: 4,
    title: "Great value for money",
    comment:
      "Battery easily lasts me 4-5 days of office use. Delivery rider was polite and allowed inspection before COD payment.",
    is_verified_purchase: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14).toISOString(),
    profile: { full_name: "Mahmudul Hasan", avatar_url: null },
  },
];

export const FALLBACK_COUPONS: Coupon[] = [
  {
    id: "coupon-mandi10",
    code: "MANDI10",
    description: "10% off on orders above ৳1,000 (max ৳500)",
    discount_type: "percentage",
    discount_value: 10,
    min_order_amount: 1000,
    max_discount_amount: 500,
    usage_limit: 1000,
    used_count: 0,
    expires_at: null,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "coupon-sky200",
    code: "SKY200",
    description: "Flat ৳200 instant discount on orders above ৳2,000",
    discount_type: "fixed",
    discount_value: 200,
    min_order_amount: 2000,
    max_discount_amount: null,
    usage_limit: 500,
    used_count: 0,
    expires_at: null,
    is_active: true,
    created_at: nowIso,
  },
  {
    id: "coupon-welcome150",
    code: "WELCOME150",
    description: "Flat ৳150 off for new Mandi Store shoppers",
    discount_type: "fixed",
    discount_value: 150,
    min_order_amount: 800,
    max_discount_amount: null,
    usage_limit: 2000,
    used_count: 0,
    expires_at: null,
    is_active: true,
    created_at: nowIso,
  },
];

const CATEGORY_SLUG_ALIASES: Record<string, string[]> = {
  electronics: ["electronics-gadgets"],
  "electronics-gadgets": ["electronics"],
  "home-kitchen": ["home-living"],
  "home-living": ["home-kitchen"],
  groceries: ["groceries-essentials"],
  "groceries-essentials": ["groceries"],
  "health-beauty": ["beauty-skincare"],
  "beauty-skincare": ["health-beauty"],
  computers: ["computing-gaming"],
  "computing-gaming": ["computers"],
};

export function getCandidateCategorySlugs(slug: string): string[] {
  const normalized = slug.trim().toLowerCase();
  const aliases = CATEGORY_SLUG_ALIASES[normalized] ?? [];
  return [normalized, ...aliases];
}

export function findCategoryBySlugOrAlias(
  categories: Category[],
  slug: string
): Category | null {
  const candidates = getCandidateCategorySlugs(slug);
  for (const candidate of candidates) {
    const found = categories.find((c) => c.slug.toLowerCase() === candidate);
    if (found) return found;
  }
  return null;
}
