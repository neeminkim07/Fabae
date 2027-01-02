const deployedBackendOrigin = "https://fabae-api.onrender.com";

export function backendOrigin(value: string | undefined) {
  const url = new URL(value?.trim() || deployedBackendOrigin);
  if (url.protocol !== "https:" || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash) {
    throw new Error("FABAE_BACKEND_ORIGIN phải là một origin HTTPS, ví dụ https://fabae-api.onrender.com.");
  }
  return url.origin;
}

export const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(self), geolocation=()",
};

export function contentSecurityPolicy(backend?: string) {
  const images = backend ?? "http://localhost:5001 http://127.0.0.1:5001";
  const connections = backend
    ? new URL(backend).origin.replace(/^https:/, "wss:")
    : "http://localhost:5001 http://127.0.0.1:5001 ws://localhost:* ws://127.0.0.1:*";
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https://res.cloudinary.com https://*.giphy.com ${images}`,
    "font-src 'self' data:",
    `connect-src 'self' https://api.giphy.com ${connections}`,
    "worker-src 'self' blob:",
    "media-src 'self' blob:",
  ].join("; ");
}
