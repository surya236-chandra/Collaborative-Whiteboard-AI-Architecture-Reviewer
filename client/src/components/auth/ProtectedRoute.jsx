import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore.js";

export function ProtectedRoute({ children }) {
  const user = useAuthStore((s) => s.user);
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping);
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <div className="abyss-grid-bg flex min-h-screen items-center justify-center">
        <div className="atelier-panel flex items-center gap-3 rounded-[2px] px-5 py-2.5 font-mono text-[10px] tracking-[0.22em] text-muted">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-sea" />
          <span>RESTORING WORKSPACE SESSION...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  }

  return children;
}
