import { createAuthClient } from "better-auth/react";
import { organizationClient } from "better-auth/client/plugins";

const authBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

export const authClient = createAuthClient({
  baseURL: authBaseUrl,
  fetchOptions: {
    credentials: "include",
  },
  plugins: [organizationClient()],
});
