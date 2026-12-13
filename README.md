# فندق القصر الملكي | Al-Qasr Royal Hotel Platform

A production-ready, high-security **Single-Hotel Direct Booking & Smart Guest Experience Platform** with Arabic (RTL default) and English (LTR) support.

## Architecture & Modules
- **Public Direct Booking (`/`, `/rooms`, `/rooms/[id]`, `/checkout`, `/booking`)**: Quiet-luxury editorial UI, real-time room inventory, server-authoritative pricing & promo engine, and cryptographically verified payment webhooks (`/api/webhooks/payments`).
- **Receptionist / Cashier Front-Desk (`/reception`, `/reception/requests`)**: Live reservations & arrivals board, payment collection (`CASH` / `POS_CARD`), atomic room check-in with 6-digit PIN + signed QR welcome slip, real-time room service & housekeeping dispatch queue, and instant checkout session revocation.
- **Smart In-Room Guest Portal (`/room/[roomNumber]`)**: Anti-abuse PIN / signed QR gate, encrypted Wi-Fi QR access, hotel directory, digital room service menu & cart, housekeeping requests, and live status tracking.
- **Hotel Owner Dashboard (`/owner`, `/owner/rooms`, `/owner/services`, `/owner/staff`)**: Executive KPIs & SVG analytics, room types & physical room CRUD, menu & Wi-Fi/directory management, and anti-escalation `RECEPTIONIST` staff management.
- **Platform Owner Control Center (`/admin`, `/admin/audit-logs`)**: Master feature-flag kill switches, white-label branding configuration, `HOTEL_OWNER` account governance, and immutable append-only `audit_logs` timeline.

## Tech Stack
- **Framework:** Next.js 15 (App Router), React 19, TypeScript (strict mode)
- **Styling & Motion:** Tailwind CSS v4, Framer Motion, Lucide Icons
- **Database & Security:** PostgreSQL + Prisma ORM, `btree_gist` anti-double-booking exclusion constraints & advisory-locked inventory trigger, RLS policies, HTTP-only JWT sessions (`jose`), `bcryptjs`, AES-256-GCM secret encryption, Zod validation, and sliding-window rate limiting.

## Quick Setup
1. Copy the environment template and configure PostgreSQL & 32+ character secrets:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Install dependencies, apply migrations, and seed demo data:
   ```powershell
   npm install
   npx prisma migrate deploy
   npx prisma db seed
   ```
3. Run the development server:
   ```powershell
   npm run dev
   ```

## Verification Scripts
```powershell
npx prisma validate
npm run typecheck
npm run verify:phase1
npm run verify:phase2
npm run verify:phase3
npm run verify:phase4
npm run build
```
