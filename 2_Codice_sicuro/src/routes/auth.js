const express = require('express');
const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const { loginRateLimiter, clearLoginAttempts } = require('../middleware/rateLimit');

const router = express.Router();

function isValidUsername(username) {
  return /^[a-zA-Z0-9_.-]{3,32}$/.test(username);
}

function isValidPassword(password) {
  return typeof password === 'string' && password.length >= 8;
}

router.get('/login', (req, res) => {
  res.render('login', { error: null });
});

router.post('/login', loginRateLimiter, async (req, res, next) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');

  const user = await userModel.findByUsername(username);
  const isValid = user && bcrypt.compareSync(password, user.passwordHash);

  if (!isValid) {
    return res.status(401).render('login', {
      error: 'Credenziali non valide',
    });
  }

  try {
    await new Promise((resolve, reject) => {
      req.session.regenerate((err) => {
        if (err) {
          reject(err);
          return;
        }

        resolve();
      });
    });
  } catch (err) {
    return next(err);
  }

  req.session.user = {
    id: user.id,
    username: user.username,
    role: user.role,
  };

  clearLoginAttempts(req);
  return res.redirect('/tasks');
});

router.get('/register', (req, res) => {
  res.render('register', { error: null });
});

router.post('/register', async (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');

  if (!isValidUsername(username) || !isValidPassword(password)) {
    return res.status(400).render('register', {
      error: 'Username o password non validi',
    });
  }

  if (await userModel.findByUsername(username)) {
    return res.status(409).render('register', {
      error: 'Impossibile creare l\'account',
    });
  }

  const passwordHash = bcrypt.hashSync(password, 12);
  await userModel.createUser({ username, passwordHash });

  return res.redirect('/login');
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

module.exports = router;
