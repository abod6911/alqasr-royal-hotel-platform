import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { DemoSwitcherBar } from "./components/DemoSwitcherBar";
import { FeatureFlagsProvider, useFeatureFlags } from "./contexts/FeatureFlagsContext";
import { HotelStoreProvider } from "./contexts/HotelStoreContext";
import { LanguageProvider } from "./contexts/LanguageContext";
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
    <LanguageProvider>
      <HotelStoreProvider>
        <FeatureFlagsProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<RootRouteGate />} />
              <Route path="/room/:roomNumber" element={<GuestPortalPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/super-admin" element={<SuperAdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <DemoSwitcherBar />
          </BrowserRouter>
        </FeatureFlagsProvider>
      </HotelStoreProvider>
    </LanguageProvider>
  );
}

export default App;
