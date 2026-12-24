import { useEffect, useState } from "react";
import { Loader2, WifiOff } from "lucide-react";
import { api } from "../../services/api.js";

export function ServerWakeupBanner() {
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) setStatus("waking");
    }, 2000);

    api
      .get("/api/health", { timeout: 45000 })
      .then(() => {
        if (active) {
          window.clearTimeout(timer);
          setStatus("ready");
        }
      })
      .catch(() => {
        if (active) {
          window.clearTimeout(timer);
          setStatus("offline");
        }
      });

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  if (status === "idle" || status === "ready") return null;

  return (
    <div
      role="status"
      className="atelier-panel fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-[2px] px-4 py-2 font-mono text-[10px] tracking-[0.14em] text-ink"
    >
      {status === "waking" ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin text-sea" />
          <span>WAKING FREE-TIER BACKEND (~20S COLD START)...</span>
        </>
      ) : (
        <>
          <WifiOff className="h-3.5 w-3.5 text-vermilion" />
          <span>BACKEND UNREACHABLE — START SERVER ON PORT 5000</span>
        </>
      )}
    </div>
  );
}
