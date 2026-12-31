import { backendOrigin, contentSecurityPolicy, securityHeaders } from "./hosting.ts";

const origin = backendOrigin(process.env.FABAE_BACKEND_ORIGIN);
const headers = {
  ...securityHeaders,
  "Content-Security-Policy": contentSecurityPolicy(origin),
};

export const config = {
  framework: "vite",
  buildCommand: "npm run build",
  outputDirectory: "dist",
  headers: [{
    source: "/((?!api(?:/|$)|avatars(?:/|$)|theme-images(?:/|$)).*)",
    headers: Object.entries(headers).map(([key, value]) => ({ key, value })),
  }],
  rewrites: [
    { source: "/api/:path*", destination: `${origin}/api/:path*` },
    { source: "/avatars/:path*", destination: `${origin}/avatars/:path*` },
    { source: "/theme-images/:path*", destination: `${origin}/theme-images/:path*` },
    { source: "/(.*)", destination: "/index.html" },
  ],
};
