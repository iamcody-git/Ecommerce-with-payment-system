const requestsByClient = new Map();
const windowMs = 60 * 1000;
const maxRequests = 15;

const chatRateLimit = (req, res, next) => {
  const now = Date.now();
  const clientId = req.ip || req.socket.remoteAddress || "unknown";
  const current = requestsByClient.get(clientId);

  if (!current || now - current.startedAt >= windowMs) {
    requestsByClient.set(clientId, { startedAt: now, count: 1 });
  } else if (current.count >= maxRequests) {
    const retryAfter = Math.ceil((windowMs - (now - current.startedAt)) / 1000);
    res.set("Retry-After", String(retryAfter));
    return res.status(429).json({
      success: false,
      message: "Too many chat requests. Please try again shortly.",
    });
  } else {
    current.count += 1;
  }

  if (requestsByClient.size > 1000) {
    for (const [key, requestWindow] of requestsByClient) {
      if (now - requestWindow.startedAt >= windowMs) {
        requestsByClient.delete(key);
      }
    }
  }

  next();
};

export default chatRateLimit;
