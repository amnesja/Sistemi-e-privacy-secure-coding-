const path = require('path');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { ready } = require('./config/database');
const { ensureCsrfToken, verifyCsrfToken } = require('./middleware/csrf');
const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');
const adminRoutes = require('./routes/admin');

const app = express();
const port = process.env.PORT || 3000;

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use(helmet());
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-me-in-env',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  },
}));

app.use(ensureCsrfToken);
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  next();
});

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));

app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/', (req, res) => {
  if (req.session.user) {
    return res.redirect('/tasks');
  }

  return res.redirect('/login');
});

app.use(verifyCsrfToken);
app.use('/', authRoutes);
app.use('/', taskRoutes);
app.use('/', adminRoutes);

app.use((req, res) => {
  res.status(404).send('Pagina non trovata');
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Errore interno del server');
});

async function start() {
  await ready;

  return app.listen(port, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = {
  app,
  start,
};
