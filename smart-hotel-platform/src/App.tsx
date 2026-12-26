import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { DemoSwitcherBar } from "./components/DemoSwitcherBar";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { FeatureFlagsProvider, useFeatureFlags } from "./contexts/FeatureFlagsContext";
import { HotelStoreProvider } from "./contexts/HotelStoreContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { GuestPortalPage } from "./modules/guest-portal/GuestPortalPage";

// Route-level code splitting: guests scanning a room QR never download admin/staff bundles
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

export function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <HotelStoreProvider>
          <ThemeProvider>
            <FeatureFlagsProvider>
              <BrowserRouter>
                <Suspense fallback={<RouteLoadingFallback />}>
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
                </Suspense>
                <DemoSwitcherBar />
              </BrowserRouter>
            </FeatureFlagsProvider>
          </ThemeProvider>
        </HotelStoreProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}

export default App;
