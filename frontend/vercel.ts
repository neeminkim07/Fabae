import { routes, type VercelConfig } from "@vercel/config/v1";
import {
  backendOrigin,
  contentSecurityPolicy,
  securityHeaders,
} from "./hosting.ts";

const origin = backendOrigin(process.env.FABAE_BACKEND_ORIGIN);

export const config: VercelConfig = {
  framework: "vite",
  buildCommand: "npm run build",
  outputDirectory: "dist",

  headers: [
    routes.header("/(.*)", [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      {
        key: "Referrer-Policy",
        value: securityHeaders["Referrer-Policy"],
      },
      {
        key: "Permissions-Policy",
        value: securityHeaders["Permissions-Policy"],
      },
      {
        key: "Content-Security-Policy",
        value: contentSecurityPolicy(origin),
      },
    ]),
  ],

  rewrites: [
  {
    source: "/api/:path*",
    destination: "https://fabae-api.onrender.com/api/:path*",
  },
  {
    source: "/avatars/:path*",
    destination: "https://fabae-api.onrender.com/avatars/:path*",
  },
  {
    source: "/theme-images/:path*",
    destination: "https://fabae-api.onrender.com/theme-images/:path*",
  },
  {
    source: "/(.*)",
    destination: "/index.html",
  },
],
};