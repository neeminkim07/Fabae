const windows = new Map();

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
}, 60_000);
cleanupTimer.unref?.();

export const consumeRateLimit = (key, { limit, windowMs }) => {
  const now = Date.now();
  let window = windows.get(key);

  if (!window || window.resetAt <= now) {
    if (windows.size >= 10_000) windows.delete(windows.keys().next().value);
    window = { count: 0, resetAt: now + windowMs };
    windows.set(key, window);
  }

  const allowed = window.count < limit;
  if (allowed) window.count += 1;
  return {
    allowed,
    remaining: Math.max(0, limit - window.count),
    retryAfter: Math.max(1, Math.ceil((window.resetAt - now) / 1000)),
  };
};

export const createRateLimit = ({ limit, windowMs }) => (req, res, next) => {
  const key = `http:${req.baseUrl}${req.path}:${req.ip || req.socket.remoteAddress || "unknown"}`;
  const { allowed, remaining, retryAfter } = consumeRateLimit(key, { limit, windowMs });
  res.set({
    "RateLimit-Limit": String(limit),
    "RateLimit-Remaining": String(remaining),
    "RateLimit-Reset": String(retryAfter),
  });

  if (!allowed) {
    res.set("Retry-After", String(retryAfter));
    return res.status(429).json({ message: "Bạn gửi quá nhiều yêu cầu. Hãy thử lại sau ít phút." });
  }
  return next();
};
