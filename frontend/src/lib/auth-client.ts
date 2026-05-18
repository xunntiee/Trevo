import { createAuthClient } from "better-auth/react";
import { organizationClient } from "better-auth/client/plugins";
import { runtimeApiBaseUrl } from "@/lib/runtime-base-url";

export const authClient = createAuthClient({
  baseURL: runtimeApiBaseUrl,
  fetchOptions: {
    credentials: "include",
  },
  plugins: [organizationClient()],
});
