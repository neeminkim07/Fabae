import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from "path"
import tailwindcss from "@tailwindcss/vite"
import { backendOrigin, contentSecurityPolicy, securityHeaders } from "./hosting.ts";
import vercelConfig from "./vercel.json" with { type: "json" };

const hostedBackend = process.env.VERCEL === "1"
  ? backendOrigin(new URL(vercelConfig.rewrites.find(({ source }) => source === "/api/:path*")!.destination).origin)
  : process.env.FABAE_BACKEND_ORIGIN ? backendOrigin(process.env.FABAE_BACKEND_ORIGIN) : undefined;

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: hostedBackend ? {
    "import.meta.env.VITE_API_URL": JSON.stringify("/api"),
    "import.meta.env.VITE_SOCKET_URL": JSON.stringify(hostedBackend),
  } : undefined,
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: { headers: securityHeaders },
  preview: { headers: { ...securityHeaders, "Content-Security-Policy": contentSecurityPolicy(hostedBackend) } },
})
