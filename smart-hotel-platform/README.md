# Smart Hotel Guest Experience & Operations Platform

White-label **Smart Hotel & Serviced Apartments Platform** built with **React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons**, and a **Supabase-ready** `HotelDataService` architecture (`src/services/dataService.ts` + `src/services/supabaseSchema.sql`).

## Modules
1. **In-Room Smart Guest Portal (`/room/:roomNumber`)** — Mobile-first app with locked room detection, optional 4-digit PIN security, 1-tap Wi-Fi + QR code, time-aware dynamic hero (Morning countdown / Pre-Checkout / Evening specials), Room Service menu + slide-up cart, 1-tap quick requests + live DND toggle, camera-enabled Maintenance reporter, live order/request stepper, revenue-generating Upsells hub, Prayer Times + Qibla compass, Smart City Guide (with Featured Partners), searchable FAQs, hybrid support (Call / WhatsApp / In-App), and optional single `externalReviewLink` (no built-in review system).
2. **Hotel Manager & Staff Dashboard (`/admin`)** — Live SLA Command Center with web-audio chime + auto-translation bridge (`AR/EN/FR/TR` → staff language), Interactive 12-Room Status Grid with 1-click Maintenance Lock and per-room printable QR/NFC URLs, full no-code CMS (brand identity, Clean White & Charcoal / Royal Black & Gold presets, menu, upsells, city guide, FAQs), Analytics & Upsell Revenue charts, and feature-flagged Website & Booking tab.
3. **Super Admin Control Panel (`/super-admin`)** — Protected by passcode (`2026` in demo) with central Feature Flags (`enablePublicBookingWebsite` locked by default).
4. **Public Hotel Website & 360° Booking Engine (`src/modules/public-website/`)** — Strictly isolated and gated by `enablePublicBookingWebsite`. Includes interactive 360° equirectangular room viewer, real-time room inventory synced with Admin, promo codes (`ROYAL15`, `WELCOME10`), mandatory digital policy agreement, and modular Payment Gateway hook.

## Quick Start
```bash
npm install
npm run dev
```
