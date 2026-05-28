import { useIsMutating } from "@tanstack/react-query";

/**
 * A thin progress strip at the top of the viewport that's visible whenever
 * any TanStack Query mutation is running. Gives users feedback that the app
 * is busy after they trigger an action — prevents double-clicks.
 */
export function GlobalMutationIndicator() {
  const mutating = useIsMutating();
  if (mutating === 0) return null;

  return (
    <div
      role="progressbar"
      aria-label="Đang xử lý"
      className="fixed inset-x-0 top-0 z-[90] h-0.5 overflow-hidden bg-primary/20"
    >
      <div className="h-full w-1/3 animate-[indeterminate_1.2s_ease-in-out_infinite] bg-primary" />
      <style>{`
        @keyframes indeterminate {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(150%); }
          100% { transform: translateX(400%); }
        }
      `}</style>
    </div>
  );
}
