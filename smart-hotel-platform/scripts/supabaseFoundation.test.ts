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
    assert.ok(tables.length >= 14, `Expected >=14 tables, found ${tables.length}`);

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
    assert.ok(secDefinerFns.length >= 10, `Expected >=10 SECURITY DEFINER functions, found ${secDefinerFns.length}`);
    assert.equal(searchPaths.length, secDefinerFns.length, "Every SECURITY DEFINER function must set search_path = public, extensions");
  });
});
