const loginAttempts = new Map();

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function getClientKey(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function loginRateLimiter(req, res, next) {
  const key = getClientKey(req);
  const now = Date.now();
  const record = loginAttempts.get(key) || { count: 0, resetAt: now + WINDOW_MS };

  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + WINDOW_MS;
  }

  record.count += 1;
  loginAttempts.set(key, record);

  if (record.count > MAX_ATTEMPTS) {
    return res.status(429).render('login', {
      error: 'Troppi tentativi. Riprova più tardi.',
    });
  }

  return next();
}

function clearLoginAttempts(req) {
  loginAttempts.delete(getClientKey(req));
}

module.exports = {
  loginRateLimiter,
  clearLoginAttempts,
};
