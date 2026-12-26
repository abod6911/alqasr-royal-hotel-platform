import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { DemoSwitcherBar } from "./components/DemoSwitcherBar";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { FeatureFlagsProvider, useFeatureFlags } from "./contexts/FeatureFlagsContext";
import { HotelStoreProvider } from "./contexts/HotelStoreContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AdminDashboardPage } from "./modules/admin-dashboard/AdminDashboardPage";
import { GuestPortalPage } from "./modules/guest-portal/GuestPortalPage";
import { LockedLandingPage } from "./modules/public-website/LockedLandingPage";
import { PublicWebsitePage } from "./modules/public-website/PublicWebsitePage";
import { SuperAdminPage } from "./modules/super-admin/SuperAdminPage";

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
              </BrowserRouter>
            </FeatureFlagsProvider>
          </ThemeProvider>
        </HotelStoreProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}

export default App;
