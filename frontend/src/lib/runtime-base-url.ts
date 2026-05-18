function resolveDefaultApiBaseUrl() {
  if (typeof window === "undefined") {
    return "http://localhost:4000";
  }

  return `${window.location.protocol}//${window.location.hostname}:4000`;
}

export const runtimeApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? resolveDefaultApiBaseUrl();
