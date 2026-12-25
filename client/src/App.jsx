import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useAuthStore } from "./store/useAuthStore.js";
import { ProtectedRoute } from "./components/auth/ProtectedRoute.jsx";
import { ServerWakeupBanner } from "./components/layout/ServerWakeupBanner.jsx";
import { ErrorBoundary } from "./components/layout/ErrorBoundary.jsx";
import { LandingPage } from "./pages/LandingPage.jsx";

// Route-level code splitting: keeps LandingPage bundle minimal and loads heavy canvas/admin chunks on demand
const AuthPage = lazy(() => import("./pages/AuthPage.jsx").then((m) => ({ default: m.AuthPage })));
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage.jsx").then((m) => ({ default: m.DashboardPage }))
);
const BoardPage = lazy(() =>
  import("./pages/BoardPage.jsx").then((m) => ({ default: m.BoardPage }))
);
const AdminPage = lazy(() =>
  import("./pages/AdminPage.jsx").then((m) => ({ default: m.AdminPage }))
);
const ProfilePage = lazy(() =>
  import("./pages/ProfilePage.jsx").then((m) => ({ default: m.ProfilePage }))
);

function RouteFallback() {
  return (
    <div className="abyss-grid-bg flex min-h-screen items-center justify-center">
      <div className="atelier-panel rounded-[2px] px-5 py-2.5 font-mono text-[10px] font-semibold tracking-[0.22em] text-sea">
        LOADING ARCHBOARD STUDIO...
      </div>
    </div>
  );
}

export function App() {
  const bootstrapSession = useAuthStore((s) => s.bootstrapSession);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ServerWakeupBanner />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route path="/board/:roomId" element={<BoardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
