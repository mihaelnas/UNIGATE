const attempts = new Map();

export function rateLimit({
  limit = 10,
  windowMs = 15 * 60 * 1000,
  message = "Trop de tentatives. Réessayez plus tard.",
} = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || "unknown";

    for (const [ip, entry] of attempts) {
      if (now - entry.startedAt >= windowMs) {
        attempts.delete(ip);
      }
    }

    let entry = attempts.get(key);

    if (!entry || now - entry.startedAt >= windowMs) {
      entry = { startedAt: now, count: 0 };
      attempts.set(key, entry);
    }

    entry.count += 1;

    if (attempts.size > 10000) {
      attempts.delete(attempts.keys().next().value);
    }

    if (entry.count > limit) {
      const retryAfter = Math.max(
        1,
        Math.ceil((windowMs - (now - entry.startedAt)) / 1000)
      );

      res.setHeader("Retry-After", String(retryAfter));

      return res.status(429).json({
        success: false,
        message,
        retry_after_seconds: retryAfter,
      });
    }

    next();
  };
}
