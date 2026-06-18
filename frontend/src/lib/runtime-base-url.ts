const DEFAULT_LOCAL_BACKEND_PORT =
  (import.meta.env.VITE_LOCAL_BACKEND_PORT ?? "").trim() || "14000";

function resolveDefaultApiBaseUrl() {
  if (typeof window === "undefined") {
    return `http://localhost:${DEFAULT_LOCAL_BACKEND_PORT}`;
  }

  const { protocol, hostname } = window.location;

  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return `${protocol}//${hostname}:${DEFAULT_LOCAL_BACKEND_PORT}`;
  }

  if (hostname.startsWith("app.")) {
    return `${protocol}//api.${hostname.slice(4)}`;
  }

  if (hostname.startsWith("www.")) {
    return `${protocol}//api.${hostname.slice(4)}`;
  }

  return `${protocol}//api.${hostname}`;
}

const configuredApiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "").trim();

export const runtimeApiBaseUrl = configuredApiBaseUrl || resolveDefaultApiBaseUrl();
