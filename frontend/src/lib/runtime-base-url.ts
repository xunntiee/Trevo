function resolveDefaultApiBaseUrl() {
  if (typeof window === "undefined") {
    return "http://localhost:4400";
  }

  return `${window.location.protocol}//${window.location.hostname}:4400`;
}

export const runtimeApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? resolveDefaultApiBaseUrl();
