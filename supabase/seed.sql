-- ============================================================================
-- MANDI STORE — IDEMPOTENT BANGLADESH E-COMMERCE SEED DATA
-- Run this in Supabase SQL Editor AFTER running supabase/schema.sql
-- ============================================================================

-- 1. STORE SETTINGS (Dynamic bKash/Nagad/Rocket, Delivery Fees & Support)
INSERT INTO public.store_settings (key, value, category, label, is_public) VALUES
  ('bkash_number', '01711-247247', 'payment', 'bKash Merchant / Personal Number', true),
  ('nagad_number', '01711-167167', 'payment', 'Nagad Merchant / Personal Number', true),
  ('rocket_number', '01711-322322', 'payment', 'Rocket DBBL Number', true),
  ('delivery_fee_inside_dhaka', '70', 'delivery', 'Inside Dhaka Delivery Fee (BDT)', true),
  ('delivery_fee_outside_dhaka', '130', 'delivery', 'Outside Dhaka Delivery Fee (BDT)', true),
  ('free_delivery_threshold', '2500', 'delivery', 'Free Delivery Minimum Order (BDT)', true),
  ('whatsapp_number', '+8801711247247', 'support', 'WhatsApp Support Number', true),
  ('support_phone', '+880 9612-247365', 'support', 'Hotline Phone Number', true),
  ('support_email', 'support@mandistore.com.bd', 'support', 'Customer Support Email', true),
  ('facebook_url', 'https://facebook.com/mandistorebd', 'support', 'Official Facebook Page', true),
  ('store_address', 'House 24, Road 11, Banani, Dhaka-1213, Bangladesh', 'general', 'Head Office Address', true)
ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  category = EXCLUDED.category,
  label = EXCLUDED.label,
  is_public = EXCLUDED.is_public,
  updated_at = NOW();

-- 2. CATEGORIES (8 Realistic Bangladesh E-Commerce Categories)
INSERT INTO public.categories (name, slug, description, icon, sort_order, is_active) VALUES
  ('Electronics & Gadgets', 'electronics', 'Smartphones, earbuds, power banks, smartwatches and accessories', 'Smartphone', 1, true),
  ('Men''s Fashion', 'mens-fashion', 'Panjabi, polo shirts, denim jeans, sneakers and watches', 'Shirt', 2, true),
  ('Women''s Fashion', 'womens-fashion', 'Kameez, sarees, handbags, cosmetics and modest wear', 'ShoppingBag', 3, true),
  ('Home & Kitchen', 'home-kitchen', 'Blenders, rice cookers, bedding, LED lamps and organizers', 'Home', 4, true),
  ('Groceries & Daily Needs', 'groceries', 'Pure Sundarban honey, premium tea, mustard oil and spices', 'ShoppingBasket', 5, true),
  ('Health & Beauty', 'health-beauty', 'Skincare, grooming kits, serums and wellness essentials', 'Sparkles', 6, true),
  ('Computers & Accessories', 'computers', 'Keyboards, mice, laptops, routers and SSD drives', 'Laptop', 7, true),
  ('Sports & Outdoors', 'sports-outdoors', 'Cricket gear, fitness mats, backpacks and cycling accessories', 'Dumbbell', 8, true)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active;

-- 3. SKY BLUE HERO BANNERS
INSERT INTO public.banners (title, subtitle, badge_text, image_url, link_url, button_text, bg_color, sort_order, is_active)
SELECT v.title, v.subtitle, v.badge_text, v.image_url, v.link_url, v.button_text, v.bg_color, v.sort_order, true
FROM (
  VALUES
    (
      'Mandi Sky Mega Flash Sale',
      'Up to 45% OFF on Smartphones, Earbuds & Home Appliances — Fast Dhaka Delivery!',
      'FLASH DEAL',
      'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=1400&q=80',
      '/products?flash=true',
      'Shop Flash Deals',
      '#0EA5E9',
      1
    ),
    (
      'Pay with bKash, Nagad or COD',
      'Free nationwide delivery on orders above ৳2,500 across all 64 districts of Bangladesh.',
      'FREE DELIVERY',
      'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1400&q=80',
      '/products?freeDelivery=true',
      'Explore Offers',
      '#0284C7',
      2
    ),
    (
      'Fresh Fashion & Festive Collection',
      'Handcrafted Panjabis, Cotton Sarees & Leather Sneakers curated for every season.',
      'NEW ARRIVALS',
      'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1400&q=80',
      '/category/womens-fashion',
      'Browse Fashion',
      '#0369A1',
      3
    )
) AS v(title, subtitle, badge_text, image_url, link_url, button_text, bg_color, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.banners b WHERE b.title = v.title
);

-- 4. PROMO COUPONS / VOUCHERS
INSERT INTO public.coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, expires_at, is_active) VALUES
  ('MANDI10', '10% off on orders above ৳1,000 (max ৳500)', 'percentage', 10, 1000, 500, 1000, NOW() + INTERVAL '90 days', true),
  ('SKY200', 'Flat ৳200 instant discount on orders above ৳2,000', 'fixed', 200, 2000, NULL, 500, NOW() + INTERVAL '60 days', true),
  ('WELCOME150', 'Flat ৳150 off for new Mandi Store shoppers', 'fixed', 150, 800, NULL, 2000, NOW() + INTERVAL '120 days', true)
ON CONFLICT (code) DO NOTHING;

-- 5. 12 SAMPLE PRODUCTS PRICED IN BDT (৳)
INSERT INTO public.products (
  category_id, name, slug, short_description, description, sku, brand,
  price, discount_price, stock, images, variants,
  is_flash_sale, flash_sale_ends_at, is_featured, is_active,
  rating_avg, rating_count, sold_count
) VALUES
(
  (SELECT id FROM public.categories WHERE slug = 'electronics' LIMIT 1),
  'SkyPods Pro ANC Wireless Earbuds',
  'skypods-pro-anc-earbuds',
  'Active Noise Cancellation, 36H battery, IPX5 sweatproof Bluetooth 5.3 earbuds.',
  'Experience crystal-clear audio with SkyPods Pro ANC. Engineered with 12mm dynamic drivers, dual-mic ENC for clear Dhaka traffic calls, USB-C fast charging, and ultra-low latency gaming mode.',
  'MS-EL-1001',
  'SkyAudio',
  3490, 2290, 48,
  ARRAY['https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Color","options":[{"label":"Arctic White","value":"White","hex":"#F8FAFC"},{"label":"Sky Blue","value":"Sky Blue","hex":"#0EA5E9"},{"label":"Matte Black","value":"Black","hex":"#0F172A"}]}]'::jsonb,
  true, NOW() + INTERVAL '18 hours', true, true, 4.8, 142, 620
),
(
  (SELECT id FROM public.categories WHERE slug = 'electronics' LIMIT 1),
  'AmazFit Pulse AMOLED Smart Watch',
  'amazfit-pulse-amoled-smartwatch',
  '1.43" AMOLED display, Bluetooth calling, SpO2 & 14-day battery life.',
  'Stay connected on the go with the AmazFit Pulse Smart Watch featuring an ultra-bright AMOLED display, 100+ sports modes, heart rate monitoring, and water resistance up to 5ATM.',
  'MS-EL-1002',
  'AmazFit',
  6990, 4850, 32,
  ARRAY['https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Strap Color","options":[{"label":"Midnight Black","value":"Black","hex":"#1E293B"},{"label":"Ocean Blue","value":"Blue","hex":"#0284C7"}]}]'::jsonb,
  true, NOW() + INTERVAL '18 hours', true, true, 4.7, 98, 410
),
(
  (SELECT id FROM public.categories WHERE slug = 'electronics' LIMIT 1),
  'PowerMax 20000mAh 22.5W Fast Power Bank',
  'powermax-20000mah-power-bank',
  'Dual USB-A + Type-C PD 22.5W super fast charging with LED percentage display.',
  'Built for Bangladesh load-shedding and long travels. Charges your smartphone up to 4.5 times with multi-layer surge protection and airline-safe Li-Polymer cells.',
  'MS-EL-1003',
  'PowerMax',
  2450, 1690, 75,
  ARRAY['https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Color","options":[{"label":"Carbon Black","value":"Black","hex":"#0F172A"},{"label":"Pearl White","value":"White","hex":"#E2E8F0"}]}]'::jsonb,
  true, NOW() + INTERVAL '18 hours', false, true, 4.6, 215, 890
),
(
  (SELECT id FROM public.categories WHERE slug = 'mens-fashion' LIMIT 1),
  'Dhaka Loom Premium Cotton Panjabi',
  'dhaka-loom-premium-cotton-panjabi',
  '100% breathable Egyptian cotton slim-fit Panjabi with minimalist collar embroidery.',
  'Tailored for comfort in Bangladesh''s warm climate. Soft-washed pure cotton fabric with subtle tonal embroidery on the placket and mandarin collar — ideal for Eid, weddings, and Jummah.',
  'MS-MF-2001',
  'Dhaka Loom',
  2650, 1890, 54,
  ARRAY['https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Size","options":[{"label":"M (38)","value":"M"},{"label":"L (40)","value":"L"},{"label":"XL (42)","value":"XL"},{"label":"XXL (44)","value":"XXL"}]},{"name":"Color","options":[{"label":"Sky Mist","value":"Sky Mist","hex":"#BAE6FD"},{"label":"Ivory White","value":"Ivory","hex":"#F8FAFC"},{"label":"Deep Navy","value":"Navy","hex":"#1E3A8A"}]}]'::jsonb,
  false, NULL, true, true, 4.9, 76, 340
),
(
  (SELECT id FROM public.categories WHERE slug = 'mens-fashion' LIMIT 1),
  'UrbanStride Breathable Knit Sneakers',
  'urbanstride-knit-sneakers',
  'Ultra-lightweight memory foam sneakers for daily commute and casual wear.',
  'Engineered with a breathable mesh upper and shock-absorbing EVA outsole for all-day walking comfort across city streets.',
  'MS-MF-2002',
  'UrbanStride',
  3200, 2150, 29,
  ARRAY['https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"EU Size","options":[{"label":"40","value":"40"},{"label":"41","value":"41"},{"label":"42","value":"42"},{"label":"43","value":"43"},{"label":"44","value":"44"}]}]'::jsonb,
  true, NOW() + INTERVAL '18 hours', true, true, 4.6, 64, 275
),
(
  (SELECT id FROM public.categories WHERE slug = 'womens-fashion' LIMIT 1),
  'Tangail Handloom Soft Cotton Saree',
  'tangail-handloom-cotton-saree',
  'Authentic 12-haat Tangail handloom saree with matching running blouse piece.',
  'Woven by master artisans in Tangail, this lightweight sky-blue and silver-bordered cotton saree drapes effortlessly for office wear, family gatherings, and festive mornings.',
  'MS-WF-3001',
  'Aarong Craft',
  3400, 2490, 41,
  ARRAY['https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Color","options":[{"label":"Sky Teal","value":"Sky Teal","hex":"#0EA5E9"},{"label":"Blush Rose","value":"Blush Rose","hex":"#F472B6"}]}]'::jsonb,
  false, NULL, true, true, 4.9, 112, 430
),
(
  (SELECT id FROM public.categories WHERE slug = 'womens-fashion' LIMIT 1),
  'Elegance Structured Leather Tote Handbag',
  'elegance-leather-tote-handbag',
  'Spacious vegan leather shoulder tote with laptop sleeve and detachable strap.',
  'Crafted with scratch-resistant pebbled vegan leather, gold-tone zippers, and organized inner compartments sized for a 14-inch laptop and daily essentials.',
  'MS-WF-3002',
  'Elegance BD',
  2850, 1950, 36,
  ARRAY['https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Color","options":[{"label":"Caramel Tan","value":"Tan","hex":"#B45309"},{"label":"Classic Black","value":"Black","hex":"#0F172A"},{"label":"Powder Blue","value":"Powder Blue","hex":"#7DD3FC"}]}]'::jsonb,
  false, NULL, false, true, 4.7, 53, 198
),
(
  (SELECT id FROM public.categories WHERE slug = 'home-kitchen' LIMIT 1),
  'ChefPro 750W 3-Jar Stainless Mixer Grinder',
  'chefpro-750w-mixer-grinder',
  'Heavy-duty copper motor grinder for spices, chutneys, and smoothies.',
  'Designed for Bangladeshi kitchens — grinds turmeric, dried chilies, and ginger-garlic paste effortlessly with overload protection and 3 food-grade stainless steel jars.',
  'MS-HK-4001',
  'ChefPro',
  5400, 3990, 22,
  ARRAY['https://images.unsplash.com/photo-1570222094114-d054a817e56b?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Color","options":[{"label":"Sky White","value":"Sky White","hex":"#E0F2FE"},{"label":"Slate Silver","value":"Silver","hex":"#94A3B8"}]}]'::jsonb,
  true, NOW() + INTERVAL '18 hours', true, true, 4.7, 89, 315
),
(
  (SELECT id FROM public.categories WHERE slug = 'groceries' LIMIT 1),
  'Sundarban Pure Raw Forest Honey (1kg)',
  'sundarban-pure-raw-honey-1kg',
  '100% natural, lab-tested raw Khalisha flower honey harvested from Sundarbans.',
  'Unprocessed, preservative-free Sundarban honey packed in a sealed food-grade glass jar. Rich in natural antioxidants and enzymes.',
  'MS-GR-5001',
  'Bangla Organic',
  1350, 990, 120,
  ARRAY['https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?auto=format&fit=crop&w=900&q=80', 'https://images.unsplash.com/photo-1471943311424-646960669fbc?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Weight","options":[{"label":"500g Jar","value":"500g","price_delta":-450},{"label":"1kg Jar","value":"1kg","price_delta":0}]}]'::jsonb,
  false, NULL, true, true, 4.9, 268, 1240
),
(
  (SELECT id FROM public.categories WHERE slug = 'health-beauty' LIMIT 1),
  'HydraGlow Niacinamide 10% + Zinc Face Serum',
  'hydraglow-niacinamide-face-serum',
  'Oil-control & pore-refining daily serum formulated for humid tropical skin.',
  'Lightweight, fragrance-free 30ml serum that visibly brightens dull skin, balances sebum, and strengthens the skin barrier without stickiness.',
  'MS-HB-6001',
  'HydraGlow',
  1150, 790, 64,
  ARRAY['https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Volume","options":[{"label":"30ml","value":"30ml"},{"label":"50ml","value":"50ml","price_delta":350}]}]'::jsonb,
  false, NULL, false, true, 4.8, 134, 580
),
(
  (SELECT id FROM public.categories WHERE slug = 'computers' LIMIT 1),
  'KeyCraft K68 RGB Mechanical Gaming Keyboard',
  'keycraft-k68-mechanical-keyboard',
  'Compact 68% hot-swappable red-switch mechanical keyboard with Type-C cable.',
  'Crisp tactile response with customizable sky-blue and RGB per-key backlighting, double-shot PBT keycaps, and full anti-ghosting for coders and gamers.',
  'MS-CP-7001',
  'KeyCraft',
  4500, 3250, 19,
  ARRAY['https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Switch","options":[{"label":"Red Linear","value":"Red"},{"label":"Brown Tactile","value":"Brown"}]}]'::jsonb,
  true, NOW() + INTERVAL '18 hours', true, true, 4.8, 71, 230
),
(
  (SELECT id FROM public.categories WHERE slug = 'sports-outdoors' LIMIT 1),
  'AeroPack 30L Water-Resistant Travel Backpack',
  'aeropack-30l-travel-backpack',
  'Anti-theft 15.6" laptop backpack with USB charging port and rain cover.',
  'Built for university, office, and Sylhet/Cox''s Bazar weekend trips. Padded ergonomic shoulder straps, luggage strap, and durable water-repellent Oxford fabric.',
  'MS-SP-8001',
  'AeroPack',
  2290, 1590, 44,
  ARRAY['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80'],
  '[{"name":"Color","options":[{"label":"Storm Gray","value":"Gray","hex":"#64748B"},{"label":"Ocean Navy","value":"Navy","hex":"#0369A1"},{"label":"Jet Black","value":"Black","hex":"#0F172A"}]}]'::jsonb,
  false, NULL, true, true, 4.7, 94, 390
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  price = EXCLUDED.price,
  discount_price = EXCLUDED.discount_price,
  stock = EXCLUDED.stock,
  is_flash_sale = EXCLUDED.is_flash_sale,
  flash_sale_ends_at = EXCLUDED.flash_sale_ends_at,
  updated_at = NOW();
