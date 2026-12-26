import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  getActiveHotelSlug,
  getSupabaseClient,
  isSupabaseConfigured,
  resetSupabaseClientForTests,
} from "../src/services/supabaseClient.ts";

const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");

function readMigration(filename: string): string {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, filename), "utf8");
}

function stripSqlComments(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/--[^\r\n]*/g, "");
}

describe("Typed Supabase client foundation", () => {
  it("falls back cleanly to null/false when env vars are unset (preserves demo mode)", () => {
    resetSupabaseClientForTests();
    assert.equal(isSupabaseConfigured(), false);
    assert.equal(getSupabaseClient(), null);
    assert.equal(getActiveHotelSlug(), "vela-royal-suites");
  });
});

describe("Supabase SQL migration contracts", () => {
  const m1 = readMigration("0001_core_multi_tenant_schema.sql");
  const m2 = readMigration("0002_rls_and_security_rpcs.sql");
  const m3 = readMigration("0003_storage_buckets.sql");
  const m1Code = stripSqlComments(m1);
  const m2Code = stripSqlComments(m2);
  const m3Code = stripSqlComments(m3);
  const allSqlCode = `${m1Code}\n${m2Code}\n${m3Code}`;

  it("enables ROW LEVEL SECURITY on every created public table", () => {
    const tableMatches = [...m1.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z0-9_]+)/g)];
    const tables = tableMatches.map((m) => m[1]);
    assert.ok(tables.length >= 15, `Expected >=15 tables, found ${tables.length}`);

    for (const tbl of tables) {
      const rlsRegex = new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY;`);
      assert.match(m2, rlsRegex, `Missing ENABLE ROW LEVEL SECURITY for public.${tbl}`);
    }
  });

  it("scopes all tenant tables by hotel_id and isolates wifi_password", () => {
    const tenantTables = [
      "hotel_private_config",
      "staff_memberships",
      "room_categories",
      "rooms",
      "stay_sessions",
      "stay_session_tokens",
      "guest_requests",
      "menu_items",
      "upsell_items",
      "hotel_events",
      "city_guide_places",
      "faq_items",
      "direct_bookings",
      "audit_logs",
    ];
    for (const tbl of tenantTables) {
      const blockRegex = new RegExp(
        `CREATE TABLE IF NOT EXISTS public\\.${tbl}\\s*\\(([\\s\\S]*?)\\n\\);`
      );
      const match = m1.match(blockRegex);
      assert.ok(match, `Table definition not found for public.${tbl}`);
      assert.match(match[1], /\bhotel_id\b/, `Table public.${tbl} must include hotel_id`);
    }

    // hotels public table must NOT contain wifi_password
    const hotelsBlock = m1.match(/CREATE TABLE IF NOT EXISTS public\.hotels\s*\(([\s\S]*?)\n\);/);
    assert.ok(hotelsBlock);
    assert.ok(!hotelsBlock[1].includes("wifi_password"));

    // hotel_private_config must have ZERO anon policies
    const privatePolicies = [...m2Code.matchAll(/CREATE POLICY[^;]*?ON public\.hotel_private_config[^;]*?;/g)];
    assert.ok(privatePolicies.length >= 1);
    for (const p of privatePolicies) {
      assert.ok(!/\bTO\s+[^;\n]*\banon\b/i.test(p[0]), `anon policy forbidden on hotel_private_config: ${p[0]}`);
    }
  });

  it("removes plaintext PIN from rooms and enforces single active stay_session per room", () => {
    const roomsBlock = m1.match(/CREATE TABLE IF NOT EXISTS public\.rooms\s*\(([\s\S]*?)\n\);/);
    assert.ok(roomsBlock);
    assert.ok(!/\bpin_code\b/.test(roomsBlock[1]), "rooms must NOT store plaintext pin_code");
    assert.match(m1, /stay_sessions_one_active_per_room_uidx/);
    assert.match(m1, /pin_hash\s+TEXT\s+NOT\s+NULL/);
    assert.match(m1, /token_hash\s+TEXT\s+NOT\s+NULL\s+UNIQUE/);
  });

  it("configures append-only audit_logs, flood trigger, realtime publication, and storage buckets", () => {
    assert.match(m1, /trg_audit_logs_no_update/);
    assert.match(m1, /trg_audit_logs_no_delete/);
    assert.match(m1, /trg_prevent_guest_request_flood/);
    assert.match(m1, /supabase_realtime/);
    assert.match(m3, /'maintenance-photos'/);
    assert.match(m3, /'hotel-media'/);
    assert.match(m3, /storage_object_hotel_id/);
  });

  it("avoids deprecated auth.role() across all migrations", () => {
    assert.ok(!/\bauth\.role\s*\(\s*\)/.test(allSqlCode), "Deprecated auth.role() found in migrations");
  });

  it("defines all 7 required SECURITY DEFINER RPCs with pinned search_path and REVOKE PUBLIC", () => {
    const requiredRpcs = [
      "verify_guest_stay_pin",
      "get_guest_portal_session",
      "submit_guest_request",
      "toggle_guest_dnd",
      "checkin_room_session",
      "checkout_room_session",
      "create_direct_booking",
    ];
    for (const rpc of requiredRpcs) {
      assert.match(m2Code, new RegExp(`CREATE OR REPLACE FUNCTION public\\.${rpc}\\b`), `Missing RPC ${rpc}`);
      assert.match(m2Code, new RegExp(`REVOKE ALL ON FUNCTION public\\.${rpc}\\b`), `Missing REVOKE ALL for ${rpc}`);
    }

    const secDefinerFns = m2Code.match(/SECURITY DEFINER/g) ?? [];
    const searchPaths = m2Code.match(/SET search_path = public, extensions/g) ?? [];
    assert.ok(secDefinerFns.length >= 12, `Expected >=12 SECURITY DEFINER functions, found ${secDefinerFns.length}`);
    assert.equal(searchPaths.length, secDefinerFns.length, "Every SECURITY DEFINER function must set search_path = public, extensions");
  });

  it("supports multi-device stay_session_tokens without overwriting master QR token_hash", () => {
    // stay_session_tokens must have ZERO anon policies
    const tokenPolicies = [...m2Code.matchAll(/CREATE POLICY[^;]*?ON public\.stay_session_tokens[^;]*?;/g)];
    assert.ok(tokenPolicies.length >= 1);
    for (const p of tokenPolicies) {
      assert.ok(!/\bTO\s+[^;\n]*\banon\b/i.test(p[0]), `anon policy forbidden on stay_session_tokens: ${p[0]}`);
    }

    const verifyPinFn = m2Code.match(
      /CREATE OR REPLACE FUNCTION public\.verify_guest_stay_pin\b([\s\S]*?)REVOKE ALL ON FUNCTION public\.verify_guest_stay_pin/
    );
    assert.ok(verifyPinFn, "verify_guest_stay_pin definition not found");
    assert.match(verifyPinFn[1], /INSERT INTO public\.stay_session_tokens/);
    assert.ok(!/UPDATE public\.stay_sessions[\s\S]*?\btoken_hash\s*=/.test(verifyPinFn[1]), "verify_guest_stay_pin must NOT overwrite stay_sessions.token_hash");

    const checkoutFn = m2Code.match(
      /CREATE OR REPLACE FUNCTION public\.checkout_room_session\b([\s\S]*?)REVOKE ALL ON FUNCTION public\.checkout_room_session/
    );
    assert.ok(checkoutFn, "checkout_room_session definition not found");
    assert.match(checkoutFn[1], /UPDATE public\.stay_session_tokens/);
    assert.match(checkoutFn[1], /UPDATE public\.stay_sessions/);

    assert.match(m2Code, /CREATE OR REPLACE FUNCTION public\.resolve_active_stay_session\b/);
    assert.match(m2Code, /CREATE OR REPLACE FUNCTION public\.validate_guest_stay_token\b/);
  });

  it("ensures hosted Supabase SQL Editor compatibility for storage and btree_gist", () => {
    assert.ok(
      !/ALTER TABLE storage\.objects/i.test(m3Code),
      "0003_storage_buckets.sql must NOT run ALTER TABLE storage.objects"
    );
    assert.match(m1Code, /set_config\('search_path',\s*'public,\s*extensions',\s*true\)/);
  });

  it("defines secure create-maintenance-upload-url Edge Function", () => {
    const fnPath = path.join(
      process.cwd(),
      "supabase",
      "functions",
      "create-maintenance-upload-url",
      "index.ts"
    );
    const corsPath = path.join(
      process.cwd(),
      "supabase",
      "functions",
      "_shared",
      "cors.ts"
    );
    assert.ok(fs.existsSync(fnPath), "create-maintenance-upload-url/index.ts must exist");
    assert.ok(fs.existsSync(corsPath), "_shared/cors.ts must exist");
    const fnCode = fs.readFileSync(fnPath, "utf8");
    const corsCode = fs.readFileSync(corsPath, "utf8");

    assert.match(corsCode, /ALLOWED_ORIGINS/);
    assert.ok(!/"Access-Control-Allow-Origin":\s*"\*"/.test(corsCode), "CORS must NOT allow wildcard *");
    assert.match(fnCode, /detectImageMagicBytes/);
    assert.match(fnCode, /MAX_UPLOADS_PER_SESSION\s*=\s*5/);
    assert.match(fnCode, /5 \* 1024 \* 1024/);
    assert.match(fnCode, /validate_guest_stay_token/);
    assert.match(fnCode, /image\/jpeg/);
    assert.match(fnCode, /image\/png/);
    assert.match(fnCode, /image\/webp/);
    assert.match(fnCode, /\.upload\(/);
  });

  it("revokes excess default anon/authenticated EXECUTE grants in 0004 migration", () => {
    const m4 = readMigration("0004_revoke_excess_rpc_grants.sql");
    const m4Code = stripSqlComments(m4);

    assert.match(
      m4Code,
      /REVOKE ALL ON FUNCTION public\.resolve_active_stay_session\([^)]+\) FROM PUBLIC,\s*anon,\s*authenticated;/i
    );
    assert.match(
      m4Code,
      /REVOKE ALL ON FUNCTION public\.validate_guest_stay_token\([^)]+\) FROM PUBLIC,\s*anon,\s*authenticated;/i
    );
    assert.match(
      m4Code,
      /REVOKE ALL ON FUNCTION public\.checkin_room_session\([^)]+\) FROM PUBLIC,\s*anon;/i
    );
    assert.match(
      m4Code,
      /REVOKE ALL ON FUNCTION public\.checkout_room_session\([^)]+\) FROM PUBLIC,\s*anon;/i
    );
  });

  it("enforces server pricing, quantity checks, photo IDOR guard, column triggers, promo_codes FOR UPDATE, and booking rate limits in 0005", () => {
    const m5 = readMigration("0005_security_hardening.sql");
    const m5Code = stripSqlComments(m5);

    // promo_codes + RLS + FOR UPDATE
    assert.match(m5Code, /CREATE TABLE IF NOT EXISTS public\.promo_codes/i);
    assert.match(m5Code, /ALTER TABLE public\.promo_codes ENABLE ROW LEVEL SECURITY;/i);
    assert.match(m5Code, /FOR UPDATE;/i);
    assert.match(m5Code, /SET used_count = used_count \+ 1/i);

    // Column-level protection triggers (SECURITY INVOKER)
    assert.match(m5Code, /trg_protect_hotels_super_admin_columns/);
    assert.match(m5Code, /trg_protect_menu_items_kitchen_columns/);
    assert.match(m5Code, /trg_protect_guest_requests_immutable_columns/);
    for (const fnName of [
      "protect_hotels_super_admin_columns",
      "protect_menu_items_kitchen_columns",
      "protect_guest_requests_immutable_columns",
    ]) {
      const fnMatch = m5Code.match(
        new RegExp(`CREATE OR REPLACE FUNCTION public\\.${fnName}\\b([\\s\\S]*?)AS \\$\\$`)
      );
      assert.ok(fnMatch, `Function header not found for ${fnName}`);
      assert.ok(
        !/SECURITY DEFINER/i.test(fnMatch[1]),
        `${fnName} must run as SECURITY INVOKER so current_user reflects caller role`
      );
    }

    // Server pricing, quantity validation, photo path IDOR check
    assert.match(m5Code, /INVALID_PHOTO_PATH/);
    assert.match(m5Code, /INVALID_ITEM_QUANTITY/);
    assert.match(m5Code, /MENU_ITEM_UNAVAILABLE/);
    assert.match(m5Code, /UPSELL_OFFER_UNAVAILABLE/);
    assert.match(m5Code, /BOOKING_RATE_LIMIT/);
  });

  it("disables mock payment gateway outside DEV mode and ships strict CSP", async () => {
    const { processModularPayment } = await import("../src/modules/public-website/paymentGateway.ts");
    await assert.rejects(
      () => processModularPayment("stripe", 100),
      /PAYMENT_GATEWAY_NOT_CONFIGURED/
    );

    const headers = fs.readFileSync(path.join(process.cwd(), "public", "_headers"), "utf8");
    assert.match(headers, /Content-Security-Policy:/);
    assert.match(headers, /script-src 'self'/);
    assert.match(headers, /frame-ancestors 'self'/);
    assert.match(headers, /X-Frame-Options:\s*SAMEORIGIN/);
    assert.ok(!/script-src[^;]*'unsafe-inline'/.test(headers));
  });

  it("isolates interactive demo sandbox storage and broadcast channel from local state", async () => {
    const {
      STORAGE_KEY,
      SYNC_CHANNEL,
      DEMO_STORAGE_KEY,
      DEMO_SYNC_CHANNEL,
      demoDataService,
    } = await import("../src/services/dataService.ts");
    assert.notEqual(DEMO_STORAGE_KEY, STORAGE_KEY);
    assert.notEqual(DEMO_SYNC_CHANNEL, SYNC_CHANNEL);
    const demoState = demoDataService.loadState();
    assert.equal(demoState.featureFlags.enablePublicBookingWebsite, true);
    assert.equal(demoState.featureFlags.enableRoomPinSecurity, false);
  });
});
