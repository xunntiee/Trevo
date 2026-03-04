import { createAuthClient } from "better-auth/react";
import { organizationClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  baseURL: "http://localhost:4000", // Backend URL
  fetchOptions: {
    // Ensure cookies are sent on cross-origin requests
    credentials: "include",
  },
  plugins: [organizationClient()],
});
