const crypto = require('crypto');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function ensureCsrfToken(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }

  res.locals.csrfToken = req.session.csrfToken;
  next();
}

function verifyCsrfToken(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const sessionToken = req.session && req.session.csrfToken;
  const providedToken = req.body?._csrf || req.query?._csrf || req.get('x-csrf-token');

  if (!sessionToken || !providedToken || providedToken !== sessionToken) {
    return res.status(403).send('CSRF token non valido');
  }

  return next();
}

module.exports = {
  ensureCsrfToken,
  verifyCsrfToken,
};
