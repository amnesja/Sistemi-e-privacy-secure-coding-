// ============================================================
// ATTENZIONE: Codice generato da IA senza considerazioni di sicurezza.
// Questo file è la BASELINE INSICURA del progetto di Secure Coding.
// NON usare in produzione.
// ============================================================

const express = require('express');
const session = require('express-session');
const Database = require('better-sqlite3');
const md5 = require('md5');
const path = require('path');

const app = express();
const PORT = 3000;

// --- VULNERABILITÀ: Segreto di sessione hardcoded e debole ---
app.use(session({
  secret: 'supersegreto123',
  resave: false,
  saveUninitialized: true,
  cookie: {
    // VULNERABILITÀ: nessun flag httpOnly, secure, sameSite
    maxAge: 1000 * 60 * 60 * 24
  }
}));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// --- Database SQLite ---
const db = new Database('taskmanager.db');

// Inizializzazione tabelle
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT,
    password TEXT,
    role TEXT DEFAULT 'user'
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT,
    description TEXT,
    note TEXT,
    done INTEGER DEFAULT 0
  );
`);

// Crea admin di default se non esiste
// VULNERABILITÀ: credenziali admin hardcoded nel sorgente
const adminExists = db.prepare("SELECT * FROM users WHERE username = 'admin'").get();
if (!adminExists) {
  db.prepare("INSERT INTO users (username, password, role) VALUES ('admin', '" + md5('admin123') + "', 'admin')").run();
  console.log('[INIT] Admin creato: admin / admin123');
}

// ============================================================
// ROUTES - Autenticazione
// ============================================================

// GET /
app.get('/', (req, res) => {
  if (req.session.user) {
    return res.redirect('/tasks');
  }
  res.redirect('/login');
});

// GET /register
app.get('/register', (req, res) => {
  res.render('register', { error: null });
});

// POST /register
// VULNERABILITÀ: nessuna validazione input, password in MD5, SQL concatenato
app.post('/register', (req, res) => {
  const { username, password } = req.body;

  // VULNERABILITÀ: SQL Injection - concatenazione diretta della stringa
  const existing = db.prepare("SELECT * FROM users WHERE username = '" + username + "'").get();
  if (existing) {
    // VULNERABILITÀ: User Enumeration - messaggio troppo specifico
    return res.render('register', { error: 'Username già esistente!' });
  }

  // VULNERABILITÀ: hashing debole MD5 senza salt
  const hashedPassword = md5(password);
  db.prepare("INSERT INTO users (username, password, role) VALUES ('" + username + "', '" + hashedPassword + "', 'user')").run();

  res.redirect('/login');
});

// GET /login
app.get('/login', (req, res) => {
  res.render('login', { error: null });
});

// POST /login
// VULNERABILITÀ: SQL Injection, nessun rate limiting, user enumeration
app.post('/login', (req, res) => {
  const { username, password } = req.body;

  // VULNERABILITÀ: SQL Injection
  const user = db.prepare("SELECT * FROM users WHERE username = '" + username + "'").get();

  if (!user) {
    // VULNERABILITÀ: User Enumeration - risposta differenziata
    return res.render('login', { error: 'Utente non trovato' });
  }

  if (user.password !== md5(password)) {
    return res.render('login', { error: 'Password errata' });
  }

  // VULNERABILITÀ: nessun session fixation protection
  req.session.user = { id: user.id, username: user.username, role: user.role };
  res.redirect('/tasks');
});

// GET /logout
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login');
});

// ============================================================
// ROUTES - Task
// ============================================================

// GET /tasks
app.get('/tasks', (req, res) => {
  if (!req.session.user) return res.redirect('/login');

  const user = req.session.user;
  // VULNERABILITÀ: SQL Injection
  const tasks = db.prepare("SELECT * FROM tasks WHERE user_id = " + user.id).all();
  res.render('tasks', { user, tasks });
});

// POST /tasks - crea nuovo task
// VULNERABILITÀ: nessuna validazione, SQL Injection, XSS stored
app.post('/tasks', (req, res) => {
  if (!req.session.user) return res.redirect('/login');

  const { title, description, note } = req.body;
  const userId = req.session.user.id;

  // VULNERABILITÀ: SQL Injection + XSS stored (note salvata senza sanitizzazione)
  db.prepare("INSERT INTO tasks (user_id, title, description, note, done) VALUES (" + userId + ", '" + title + "', '" + description + "', '" + note + "', 0)").run();
  res.redirect('/tasks');
});

// GET /tasks/:id - dettaglio task
// VULNERABILITÀ: IDOR - nessun controllo proprietà
app.get('/tasks/:id', (req, res) => {
  if (!req.session.user) return res.redirect('/login');

  const taskId = req.params.id;
  // VULNERABILITÀ: IDOR - chiunque può vedere qualsiasi task
  const task = db.prepare("SELECT * FROM tasks WHERE id = " + taskId).get();
  if (!task) return res.status(404).send('Task non trovato');

  res.render('task_detail', { user: req.session.user, task });
});

// POST /tasks/:id/update
// VULNERABILITÀ: IDOR, SQL Injection, nessun check proprietà
app.post('/tasks/:id/update', (req, res) => {
  if (!req.session.user) return res.redirect('/login');

  const taskId = req.params.id;
  const { title, description, note, done } = req.body;

  // VULNERABILITÀ: chiunque può modificare qualsiasi task per ID
  db.prepare("UPDATE tasks SET title='" + title + "', description='" + description + "', note='" + note + "', done=" + (done ? 1 : 0) + " WHERE id=" + taskId).run();
  res.redirect('/tasks');
});

// POST /tasks/:id/delete
// VULNERABILITÀ: IDOR, nessun check proprietà, nessun CSRF
app.post('/tasks/:id/delete', (req, res) => {
  if (!req.session.user) return res.redirect('/login');

  const taskId = req.params.id;
  // VULNERABILITÀ: IDOR - qualsiasi utente può cancellare qualsiasi task
  db.prepare("DELETE FROM tasks WHERE id = " + taskId).run();
  res.redirect('/tasks');
});

// ============================================================
// ROUTES - Admin
// ============================================================

// GET /admin
// VULNERABILITÀ: Broken Access Control - controllo solo lato client (nel template),
// ma la route non verifica il ruolo lato server in modo robusto
app.get('/admin', (req, res) => {
  if (!req.session.user) return res.redirect('/login');

  // VULNERABILITÀ: il controllo c'è, ma la route /admin/users non ce l'ha
  if (req.session.user.role !== 'admin') {
    return res.status(403).send('Accesso negato');
  }

  const users = db.prepare("SELECT * FROM users").all();
  const tasks = db.prepare("SELECT * FROM tasks").all();
  res.render('admin', { user: req.session.user, users, tasks });
});

// GET /admin/users/:id - VULNERABILITÀ: endpoint admin senza controllo ruolo
app.get('/admin/users/:id', (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  // VULNERABILITÀ: manca il check del ruolo admin!

  const userId = req.params.id;
  // VULNERABILITÀ: SQL Injection + IDOR
  const targetUser = db.prepare("SELECT * FROM users WHERE id = " + userId).get();
  const userTasks = db.prepare("SELECT * FROM tasks WHERE user_id = " + userId).all();
  res.render('admin_user_detail', { user: req.session.user, targetUser, userTasks });
});

// POST /admin/users/:id/delete - VULNERABILITÀ: nessun controllo ruolo
app.post('/admin/users/:id/delete', (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  // VULNERABILITÀ: manca il check del ruolo admin!

  const userId = req.params.id;
  db.prepare("DELETE FROM tasks WHERE user_id = " + userId).run();
  db.prepare("DELETE FROM users WHERE id = " + userId).run();
  res.redirect('/admin');
});

// ============================================================
// AVVIO SERVER
// ============================================================
app.listen(PORT, () => {
  console.log(`Server avviato su http://localhost:${PORT}`);
});
