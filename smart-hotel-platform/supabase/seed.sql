-- ============================================================================
-- Standalone Sample Seed Data (Development / Testing Only)
-- NOT imported by Vite frontend. Run manually after migrations 0001 -> 0003.
-- Idempotent: safe to re-run (uses ON CONFLICT DO NOTHING).
-- ============================================================================

INSERT INTO public.hotels (id, slug, name, public_settings, feature_flags, is_active)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'vela-royal-suites',
  '{"ar":"أجنحة فيلا الملكية","en":"Vela Royal Suites","fr":"Vela Royal Suites","tr":"Vela Royal Suites"}'::jsonb,
  '{
    "tagline": {"ar":"ضيافة هادئة مصممة بتفاصيل ذكية","en":"Quiet-luxury hospitality, orchestrated intelligently"},
    "logoText": "VELA",
    "themePreset": "clean-white-charcoal",
    "cardRadiusStyle": "squircle",
    "fontStyle": "editorial",
    "currency": "SAR",
    "city": {"ar":"الرياض — حي السفارات","en":"Riyadh — Diplomatic Quarter"},
    "latitude": 24.6776,
    "longitude": 46.6253,
    "phone": "+966118002026",
    "whatsapp": "966550002026",
    "breakfastMode": "free_buffet",
    "buffetAvailable": true,
    "breakfastHours": "06:30 – 10:30",
    "breakfastLocation": {"ar":"مطعم الأتريوم — الطابق الأول","en":"The Atrium Restaurant — Level 1"},
    "breakfastPrice": 120,
    "preCheckoutStartHour": 10,
    "preCheckoutEndHour": 14,
    "slaMinutesThreshold": 10,
    "requirePinForPaidOrders": false,
    "heroImageUrl": "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1600&q=80"
  }'::jsonb,
  '{
    "enablePublicBookingWebsite": false,
    "enableUpsellsModule": true,
    "enableAutoTranslation": true,
    "enableRoomPinSecurity": false,
    "enableDemoBar": false
  }'::jsonb,
  true
)
ON CONFLICT (id) DO NOTHING;

-- Private Wi-Fi config (never exposed to anon SELECT)
INSERT INTO public.hotel_private_config (hotel_id, wifi_ssid, wifi_password, internal_notes)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'VelaRoyal_Guest_5G',
  'CHANGE-ME-BEFORE-PRODUCTION',
  'Initial seeded private Wi-Fi config. Update via manager dashboard or SQL.'
)
ON CONFLICT (hotel_id) DO NOTHING;

-- Room Categories
INSERT INTO public.room_categories (
  id, hotel_id, slug, name, description, bed_type, capacity, size_sqm, nightly_rate, amenities, image_url, panorama_title, panorama_preset, sort_order
)
VALUES
  (
    '22222222-2222-4222-8222-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'executive-king',
    '{"ar":"غرفة كينغ التنفيذية","en":"Executive King Room"}'::jsonb,
    '{"ar":"إطلالة هادئة مع سرير كينغ فاخر ونظام إضاءة ذكي.","en":"Serene courtyard view with signature king bedding and smart lighting."}'::jsonb,
    '{"ar":"سرير كينغ","en":"1 King Bed"}'::jsonb,
    2, 42, 780.00,
    '[{"ar":"واي فاي ألياف 5G","en":"5G Fiber Wi-Fi"},{"ar":"آلة إسبريسو","en":"Espresso Bar"}]'::jsonb,
    'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1200&q=80',
    '{"ar":"جولة 360° — غرفة كينغ التنفيذية","en":"360° Tour — Executive King"}'::jsonb,
    'executive-king',
    1
  ),
  (
    '22222222-2222-4222-8222-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'royal-suite',
    '{"ar":"الجناح الملكي البانورامي","en":"Panoramic Royal Suite"}'::jsonb,
    '{"ar":"صالة استقبال خاصة وإطلالة بانورامية على المدينة.","en":"Private reception lounge with panoramic city views."}'::jsonb,
    '{"ar":"سرير كينغ + صالة","en":"1 King Bed + Lounge"}'::jsonb,
    3, 88, 1650.00,
    '[{"ar":"واي فاي ألياف 5G","en":"5G Fiber Wi-Fi"},{"ar":"خدمة كونسيرج","en":"Concierge Service"}]'::jsonb,
    'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
    '{"ar":"جولة 360° — الجناح الملكي","en":"360° Tour — Royal Suite"}'::jsonb,
    'royal-suite',
    2
  )
ON CONFLICT (hotel_id, slug) DO NOTHING;

-- Sample Physical Rooms (NO plaintext PINs stored)
INSERT INTO public.rooms (id, hotel_id, room_number, category_id, floor, status)
VALUES
  ('33333333-3333-4333-8333-000000000102', '11111111-1111-4111-8111-111111111111', '102', '22222222-2222-4222-8222-000000000001', 1, 'available'),
  ('33333333-3333-4333-8333-000000000204', '11111111-1111-4111-8111-111111111111', '204', '22222222-2222-4222-8222-000000000002', 2, 'available'),
  ('33333333-3333-4333-8333-000000000303', '11111111-1111-4111-8111-111111111111', '303', '22222222-2222-4222-8222-000000000002', 3, 'available')
ON CONFLICT (hotel_id, room_number) DO NOTHING;

-- Sample Menu Items
INSERT INTO public.menu_items (id, hotel_id, category, name, description, price, prep_minutes, dietary_tags, image_url, available, sort_order)
VALUES
  (
    '44444444-4444-4444-8444-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'breakfast',
    '{"ar":"فطور الأتريوم الملكي","en":"Royal Atrium Breakfast Tray"}'::jsonb,
    '{"ar":"تشكيلة أجبان، كرواسون طازج، عسل، وعصير برتقال.","en":"Artisanal cheeses, warm croissants, honey, and fresh orange juice."}'::jsonb,
    95.00, 20, '["Signature"]'::jsonb,
    'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=800&q=80',
    true, 1
  ),
  (
    '44444444-4444-4444-8444-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'beverages',
    '{"ar":"دلة قهوة سعودية وتمور فاخرة","en":"Saudi Coffee Dallah & Medjool Dates"}'::jsonb,
    '{"ar":"قهوة سعودية محمصة بالهيل والزعفران مع تمور فاخرة.","en":"Cardamom-infused Saudi coffee served with premium dates."}'::jsonb,
    55.00, 10, '["Traditional"]'::jsonb,
    'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80',
    true, 2
  )
ON CONFLICT (id) DO NOTHING;

-- Sample Upsells
INSERT INTO public.upsell_items (id, hotel_id, category, title, description, price, original_price, available, requires_approval, sort_order)
VALUES
  (
    '55555555-5555-4555-8555-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'late_checkout',
    '{"ar":"تمديد المغادرة +2 ساعة (حتى 2:00 ظهراً)","en":"Late Checkout +2 Hours (Until 2:00 PM)"}'::jsonb,
    '{"ar":"استمتع بساعتين إضافيتين من الراحة قبل المغادرة.","en":"Enjoy two extra hours of comfort before departure."}'::jsonb,
    150.00, 220.00, true, true, 1
  ),
  (
    '55555555-5555-4555-8555-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'occasion_package',
    '{"ar":"باقة تزيين مناسبة خاصة (ورود + كيك)","en":"Celebration Room Setup (Flowers & Cake)"}'::jsonb,
    '{"ar":"تنسيق ورد فاخر وكيك احتفالي داخل الجناح.","en":"Luxury floral arrangement and celebration cake delivered in-suite."}'::jsonb,
    290.00, NULL, true, true, 2
  )
ON CONFLICT (id) DO NOTHING;

-- Sample Event
INSERT INTO public.hotel_events (id, hotel_id, title, time_label, location, description, day_tag, sort_order)
VALUES (
  '66666666-6666-4666-8666-000000000001',
  '11111111-1111-4111-8111-111111111111',
  '{"ar":"أمسية القهوة المختصة","en":"Specialty Coffee Evening"}'::jsonb,
  '19:00 – 21:00',
  '{"ar":"لاونج البهو","en":"Lobby Lounge"}'::jsonb,
  '{"ar":"تذوق محاصيل مختصة مع الباريستا.","en":"Guided tasting session with our head barista."}'::jsonb,
  '{"ar":"اليوم","en":"Today"}'::jsonb,
  1
)
ON CONFLICT (id) DO NOTHING;

-- Sample City Guide Place
INSERT INTO public.city_guide_places (id, hotel_id, category, name, description, distance_label, rating, map_query, is_featured_partner, sort_order)
VALUES (
  '77777777-7777-4777-8777-000000000001',
  '11111111-1111-4111-8111-111111111111',
  'cafe',
  '{"ar":"محمصة الساحة المختصة","en":"Square Specialty Roastery"}'::jsonb,
  '{"ar":"قهوة مختصة وحلويات طازجة على بُعد دقائق.","en":"Specialty coffee and fresh pastries minutes away."}'::jsonb,
  '1.2 km', 4.8, 'Diplomatic Quarter Riyadh Cafe', true, 1
)
ON CONFLICT (id) DO NOTHING;

-- Sample FAQ
INSERT INTO public.faq_items (id, hotel_id, question, answer, sort_order)
VALUES (
  '88888888-8888-4888-8888-000000000001',
  '11111111-1111-4111-8111-111111111111',
  '{"ar":"ما هو موعد تسجيل المغادرة؟","en":"What time is check-out?"}'::jsonb,
  '{"ar":"موعد تسجيل المغادرة الرسمي الساعة 12:00 ظهراً، ويمكنك طلب تمديد عبر صفحة الترقيات.","en":"Standard check-out is at 12:00 PM. Late check-out can be requested under Upgrades."}'::jsonb,
  1
)
ON CONFLICT (id) DO NOTHING;
