import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { DemoSwitcherBar } from "./components/DemoSwitcherBar";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { CinematicLogoIntro } from "./components/common/CinematicLogoIntro";
import { FeatureFlagsProvider, useFeatureFlags } from "./contexts/FeatureFlagsContext";
import { HotelStoreProvider } from "./contexts/HotelStoreContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { GuestPortalPage } from "./modules/guest-portal/GuestPortalPage";

// Route-level code splitting: guests scanning a room QR never download admin/staff/demo bundles
const AdminDashboardPage = lazy(() =>
  import("./modules/admin-dashboard/AdminDashboardPage").then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const SuperAdminPage = lazy(() =>
  import("./modules/super-admin/SuperAdminPage").then((m) => ({
    default: m.SuperAdminPage,
  }))
);
const PublicWebsitePage = lazy(() =>
  import("./modules/public-website/PublicWebsitePage").then((m) => ({
    default: m.PublicWebsitePage,
  }))
);
const LockedLandingPage = lazy(() =>
  import("./modules/public-website/LockedLandingPage").then((m) => ({
    default: m.LockedLandingPage,
  }))
);
const DemoSandboxShell = lazy(() =>
  import("./modules/demo-sandbox/DemoSandboxShell").then((m) => ({
    default: m.DemoSandboxShell,
  }))
);
const DemoHubPage = lazy(() =>
  import("./modules/demo-sandbox/DemoHubPage").then((m) => ({
    default: m.DemoHubPage,
  }))
);
const DemoSplitViewPage = lazy(() =>
  import("./modules/demo-sandbox/DemoSplitViewPage").then((m) => ({
    default: m.DemoSplitViewPage,
  }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4">
      <Loader2 className="h-7 w-7 animate-spin text-[var(--accent-gold)]" />
    </div>
  );
}

function RootRouteGate() {
  const { isEnabled } = useFeatureFlags();
  return isEnabled("enablePublicBookingWebsite") ? (
    <PublicWebsitePage />
  ) : (
    <LockedLandingPage />
  );
}

function ProductionAppRoutes() {
  return (
    <HotelStoreProvider>
      <ThemeProvider>
        <FeatureFlagsProvider>
          <Routes>
            <Route path="/" element={<RootRouteGate />} />
            <Route path="/room/:roomNumber" element={<GuestPortalPage />} />
            <Route path="/room/:roomNumber/:section" element={<GuestPortalPage />} />
            <Route path="/admin" element={<AdminDashboardPage key="admin" />} />
            <Route path="/kitchen" element={<AdminDashboardPage key="kitchen" lockedRole="kitchen" />} />
            <Route path="/room-service" element={<AdminDashboardPage key="room_service" lockedRole="room_service" />} />
            <Route path="/reception" element={<AdminDashboardPage key="reception" lockedRole="reception" />} />
            <Route path="/housekeeping" element={<AdminDashboardPage key="housekeeping" lockedRole="housekeeping" />} />
            <Route path="/maintenance" element={<AdminDashboardPage key="maintenance" lockedRole="maintenance" />} />
            <Route path="/super-admin" element={<SuperAdminPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <DemoSwitcherBar />
        </FeatureFlagsProvider>
      </ThemeProvider>
    </HotelStoreProvider>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              {/* 100% isolated in-browser Interactive Demo Sandbox (zero Supabase calls) */}
              <Route path="/demo" element={<DemoSandboxShell />}>
                <Route index element={<DemoHubPage />} />
                <Route path="split" element={<DemoSplitViewPage />} />
                <Route path="room/:roomNumber" element={<GuestPortalPage />} />
                <Route path="room/:roomNumber/:section" element={<GuestPortalPage />} />
                <Route path="admin" element={<AdminDashboardPage key="demo-admin" />} />
                <Route path="kitchen" element={<AdminDashboardPage key="demo-kitchen" lockedRole="kitchen" />} />
                <Route path="room-service" element={<AdminDashboardPage key="demo-room-service" lockedRole="room_service" />} />
                <Route path="reception" element={<AdminDashboardPage key="demo-reception" lockedRole="reception" />} />
                <Route path="housekeeping" element={<AdminDashboardPage key="demo-housekeeping" lockedRole="housekeeping" />} />
                <Route path="maintenance" element={<AdminDashboardPage key="demo-maintenance" lockedRole="maintenance" />} />
                <Route path="super-admin" element={<SuperAdminPage />} />
                <Route path="website" element={<PublicWebsitePage />} />
                <Route path="*" element={<Navigate to="/demo" replace />} />
              </Route>

              {/* Production App Routes */}
              <Route path="/*" element={<ProductionAppRoutes />} />
            </Routes>
          </Suspense>
          <CinematicLogoIntro />
        </BrowserRouter>
      </LanguageProvider>
    </ErrorBoundary>
  );
}

export default App;
