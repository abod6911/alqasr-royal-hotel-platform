# Supabase Backend Setup — Smart Hotel Platform (Phase 1)

هذا المجلد يحتوي على البنية الإنتاجية الكاملة لقاعدة بيانات **Supabase / PostgreSQL** متعددة الفنادق (`hotel_id`).

## ترتيب التنفيذ (Execution Order)
نفّذ الملفات بالترتيب التالي عبر **Supabase Dashboard → SQL Editor** أو عبر **Supabase CLI (`supabase db push`)**:

1. `migrations/0001_core_multi_tenant_schema.sql` — الجداول (14 جدولاً)، الفهارس، قيود منع تداخل الحجوزات، `audit_logs` للكتابة فقط، حماية الإغراق (`<= 3 طلبات / 60 ثانية`)، وتفعيل `supabase_realtime`.
2. `migrations/0002_rls_and_security_rpcs.sql` — تفعيل RLS على جميع الجداول، سياسات العزل حسب الفندق والدور، و7 دوال `SECURITY DEFINER` محمية.
3. `migrations/0003_storage_buckets.sql` — إنشاء حاويتي `maintenance-photos` (خاصة) و`hotel-media` (عامة للقراءة فقط) مع سياسات عزل حسب `{hotel_id}/...`.
4. `migrations/0004_revoke_excess_rpc_grants.sql` — سحب صلاحيات `EXECUTE` الافتراضية الزائدة من `anon`/`authenticated` على الدوال الداخلية ودوال الموظفين ودالة Edge Function.
5. `migrations/0005_security_hardening.sql` — تسعير خادمي والتحقق من الكميات ومسار الصور داخل `submit_guest_request`، تقييد أعمدة `UPDATE` بالـ Triggers، جدول `promo_codes` بقفل `FOR UPDATE`، وحماية `create_direct_booking` من الإغراق.
6. `seed.sql` *(اختياري للتجربة فقط)* — بيانات فندق تجريبي واحد (`vela-royal-suites`).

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

## نشر دالة رفع صور الصيانة (Edge Function)
```bash
supabase functions deploy create-maintenance-upload-url --no-verify-jwt
```
> **لماذا `--no-verify-jwt`؟** لأن النزيل داخل الغرفة ليس مستخدماً مسجّلاً بـ Supabase Auth JWT، بل يملك `stayToken` الخاص بجلسة الغرفة. الأمان مطبّق بالكامل داخل الدالة عبر RPC `public.validate_guest_stay_token` (محصور بـ `service_role`)، ويُنشأ مسار الملف على الخادم باستخدام `hotel_id` المسترجَع فقط مع التحقق من النوع (`jpeg`/`png`/`webp`) والحجم (`<= 5MB`).

## Execution Order (English Summary)
1. Apply `migrations/0001_core_multi_tenant_schema.sql`
2. Apply `migrations/0002_rls_and_security_rpcs.sql`
3. Apply `migrations/0003_storage_buckets.sql`
4. Apply `migrations/0004_revoke_excess_rpc_grants.sql`
5. Apply `migrations/0005_security_hardening.sql`
6. Optionally apply `seed.sql` for sample data (`vela-royal-suites`)
7. Populate `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_DEFAULT_HOTEL_SLUG` in `smart-hotel-platform/.env` (never expose `service_role` in the frontend).
8. Deploy the guest maintenance photo upload Edge Function with `supabase functions deploy create-maintenance-upload-url --no-verify-jwt` (security is enforced internally via `validate_guest_stay_token`, magic-byte inspection, origin allowlist `ALLOWED_ORIGINS`, and per-session quota).
