import { WifiOff } from "lucide-react";
import { useNetworkStatus } from "@/hooks/use-network-status";

/**
 * Shows a sticky banner at the top of the screen when the browser is offline.
 * Place once at the app root (e.g. in App.tsx) — it auto-hides when online.
 */
export function OfflineBanner() {
  const { isOnline } = useNetworkStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950 shadow-md"
    >
      <WifiOff className="size-4" />
      <span>Bạn đang mất kết nối Internet. Một số thao tác có thể không hoạt động.</span>
    </div>
  );
}
