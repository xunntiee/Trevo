export const loyaltyEnabled =
  (import.meta.env.VITE_LOYALTY_ENABLED ?? "false").trim().toLowerCase() === "true";
