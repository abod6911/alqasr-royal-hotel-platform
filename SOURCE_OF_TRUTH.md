# Source of Truth & Deployment Governance

## Active Product (Source of Truth)
- **Directory:** `smart-hotel-platform/`
- **Stack:** React 19 + Vite 6 + Tailwind CSS v4 + TypeScript SPA (Supabase PostgreSQL / Realtime / Auth / Storage planned for Phase 1+).
- **Cloudflare Worker Name:** `alqasr-royal-hotel-platform` (configured in `smart-hotel-platform/wrangler.jsonc`, serving `./dist` as a Single-Page Application).

## Frozen Legacy Reference (Read-Only)
- **Directories & Files (Repository Root):** `app/`, `components/`, `lib/`, `services/`, `prisma/`, `scripts/`, `next.config.ts`, `open-next.config.ts`, `middleware.ts`, `package.json`, and root `wrangler.jsonc`.
- **Purpose:** Kept strictly as a read-only architectural reference (e.g., `StaySession` lifecycle, 6-digit PIN rotation, HMAC webhook verification, immutable `audit_logs` trigger patterns).
- **Archive Worker Name:** Root `wrangler.jsonc` has been renamed to `alqasr-legacy-nextjs-archive` to eliminate collision with the active Worker. Do NOT deploy or delete these legacy files unless explicitly approved.

## CI/CD & Deployment Rules
- `.github/workflows/deploy-cloudflare.yml` exclusively verifies and deploys `smart-hotel-platform/` on pushes to `main` (and `workflow_dispatch`):
  1. `npm ci`
  2. `npm run typecheck`
  3. `npm test`
  4. `npm run build`
  5. `cloudflare/wrangler-action@v3` (`workingDirectory: smart-hotel-platform`, `command: deploy`)
- Required GitHub Secrets for live deployment: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
- All active feature development and testing must happen inside `smart-hotel-platform/`.

## Security Hygiene Rules
- Never commit real `.env`, `.env.local`, `.env.production`, or credential files. Only `smart-hotel-platform/.env.example` (empty/placeholder values) is tracked.
- Never re-enable `ALLOW_EDGE_KV_SECRETS` or allow development fallback secrets in production configurations.
- Phase 1+ must migrate auth, passcodes, room PINs, and guest request persistence off browser `localStorage`/`sessionStorage` onto server-enforced Supabase Auth, RLS, and Edge Functions.
