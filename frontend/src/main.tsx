import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import App from "./App.tsx";
import { ThemeProvider } from "./components/theme-provider.tsx";
import { applyTrevoFavicon } from "./lib/brand.ts";

const queryClient = new QueryClient();
const CHUNK_RELOAD_KEY = "trevo:chunk-reload-attempted";

try {
  window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
} catch {
  // Ignore sessionStorage issues during bootstrap.
}

applyTrevoFavicon();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <App />
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
