# Supabase Backend Setup — Smart Hotel Platform (Phase 1)

هذا المجلد يحتوي على البنية الإنتاجية الكاملة لقاعدة بيانات **Supabase / PostgreSQL** متعددة الفنادق (`hotel_id`).

## ترتيب التنفيذ (Execution Order)
نفّذ الملفات بالترتيب التالي عبر **Supabase Dashboard → SQL Editor** أو عبر **Supabase CLI (`supabase db push`)**:

1. `migrations/0001_core_multi_tenant_schema.sql` — الجداول (14 جدولاً)، الفهارس، قيود منع تداخل الحجوزات، `audit_logs` للكتابة فقط، حماية الإغراق (`<= 3 طلبات / 60 ثانية`)، وتفعيل `supabase_realtime`.
2. `migrations/0002_rls_and_security_rpcs.sql` — تفعيل RLS على جميع الجداول، سياسات العزل حسب الفندق والدور، و7 دوال `SECURITY DEFINER` محمية.
3. `migrations/0003_storage_buckets.sql` — إنشاء حاويتي `maintenance-photos` (خاصة) و`hotel-media` (عامة للقراءة فقط) مع سياسات عزل حسب `{hotel_id}/...`.
4. `seed.sql` *(اختياري للتجربة فقط)* — بيانات فندق تجريبي واحد (`vela-royal-suites`).

## متغيرات البيئة المطلوبة (`smart-hotel-platform/.env`)
انسخ `smart-hotel-platform/.env.example` إلى `.env` ثم ضع القيم:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` *(مفتاح anon/publishable فقط — لا تضع `service_role` في الواجهة أبداً)*
- `VITE_DEFAULT_HOTEL_SLUG` *(الافتراضي: `vela-royal-suites`)*
- `VITE_TRANSLATION_API_URL` *(اختياري)*

## تعيين أول مدير/سوبر أدمن (First Staff Membership)
بعد إنشاء المستخدم في **Supabase Auth → Users**، انسخ `user_id` ونفّذ:

```sql
INSERT INTO public.staff_memberships (user_id, hotel_id, role, display_name)
VALUES ('<AUTH_USER_UUID>', '11111111-1111-4111-8111-111111111111', 'manager', 'Hotel Manager');

-- أو لمنح صلاحية سوبر أدمن على جميع الفنادق:
INSERT INTO public.staff_memberships (user_id, hotel_id, role, display_name)
VALUES ('<AUTH_USER_UUID>', NULL, 'super_admin', 'Platform Owner');
```

## Execution Order (English Summary)
1. Apply `migrations/0001_core_multi_tenant_schema.sql`
2. Apply `migrations/0002_rls_and_security_rpcs.sql`
3. Apply `migrations/0003_storage_buckets.sql`
4. Optionally apply `seed.sql` for sample data (`vela-royal-suites`)
5. Populate `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_DEFAULT_HOTEL_SLUG` in `smart-hotel-platform/.env` (never expose `service_role` in the frontend).
6. Note: Guest photo uploads to private `maintenance-photos` should use short-lived signed upload URLs minted by an Edge Function in Phase 2+.
