import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const rootEnv = loadEnv(mode, path.resolve(__dirname, ".."), "");
  const frontendPort = Number(rootEnv.FRONTEND_PORT || "17617");
  const backendPort = String(rootEnv.BACKEND_PORT || "14000");

  return {
    envDir: path.resolve(__dirname, ".."),
    define: {
      "import.meta.env.VITE_LOCAL_BACKEND_PORT": JSON.stringify(backendPort),
    },
    plugins: [react(), tailwindcss()],
    server: {
      port: frontendPort,
      host: "127.0.0.1",
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            "react-vendor": ["react", "react-dom", "react-router-dom"],
            "query-vendor": ["@tanstack/react-query"],
            "ui-vendor": [
              "@radix-ui/react-dialog",
              "@radix-ui/react-dropdown-menu",
              "@radix-ui/react-select",
              "@radix-ui/react-tabs",
              "@radix-ui/react-tooltip",
              "@radix-ui/react-checkbox",
              "@radix-ui/react-avatar",
              "@radix-ui/react-collapsible",
              "@radix-ui/react-label",
              "@radix-ui/react-separator",
              "@radix-ui/react-slot",
              "@radix-ui/react-toggle",
              "@radix-ui/react-toggle-group",
            ],
            charts: ["recharts"],
            auth: ["better-auth"],
          },
        },
      },
    },
  };
});
