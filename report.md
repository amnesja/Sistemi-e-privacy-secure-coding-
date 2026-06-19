# Secure Coding Report

## 1. Introduzione
Il progetto e un task manager web in Node.js con autenticazione, gestione dei task e pannello amministrativo. La baseline in `1_Codice_Originale` e volutamente insicura per scopo didattico; la versione in `2_Codice_sicuro` applica i fix di hardening richiesti per ridurre il rischio di injection, IDOR, XSS, CSRF e abuso delle sessioni.

Questo report documenta l'analisi della baseline, i fix introdotti, il threat model e l'appendice IA richiesta dal corso.

## 2. Analisi della Baseline Insicura

| Vulnerabilita | Dove | OWASP / Categoria | Rischio | Evidenza sintetica |
| --- | --- | --- | --- | --- |
| Broken Access Control / IDOR | `GET /tasks/:id`, `POST /tasks/:id/update`, `POST /tasks/:id/delete`, `GET /admin/users/:id`, `POST /admin/users/:id/delete` | A01: Broken Access Control | Alto | Le route usano solo l'ID nel path e non verificano la proprieta della risorsa o il ruolo admin. |
| SQL Injection | Login, register, task CRUD, admin user endpoints | A03: Injection | Alto | Query costruite concatenando input utente dentro stringhe SQL. |
| Cryptographic Failures | Hash password con `md5` | A02: Cryptographic Failures | Alto | Le password sono hashate con MD5 senza salt. |
| Security Misconfiguration | Secret sessione hardcoded, cookie poco protetto | A05: Security Misconfiguration | Alto | `secret` nel sorgente e cookie senza `httpOnly`, `secure`, `sameSite`. |
| Authentication Failures | Login con messaggi distinti e nessun rate limit | A07: Identification and Authentication Failures | Medio/Alto | Consente user enumeration e brute force facilitato. |
| Session Fixation | Login senza rigenerazione della sessione | A07: Identification and Authentication Failures | Medio | L'identificatore di sessione non veniva rigenerato dopo il login. |
| Stored XSS | Campo `note` nei task | A03 / XSS | Alto | Il template renderizza output raw con `<%- %>`. |
| CSRF | Form di modifica/cancellazione | A01 / A05 a seconda della tassonomia usata | Alto | Nessun token CSRF nelle richieste che mutano stato. |
| Information Disclosure | Hash password visibili nel pannello admin | A02 / A05 a seconda della tassonomia usata | Medio | Gli hash delle password erano esposti nella vista admin e nella vista dettaglio utente. |

## 3. Fix Implementati nella Versione Sicura

- Password migrate da MD5 a `bcryptjs` con salt incorporato e cost factor 12.
- Query SQL convertite in statement parametrizzati.
- Login protetto con rate limiting e messaggi generici.
- Sessione rigenerata dopo autenticazione.
- Cookie di sessione con `httpOnly`, `sameSite` e `secure` in produzione.
- Controlli di ownership sulle route dei task.
- Controlli di ruolo su tutte le route admin.
- Output EJS escapato con `<%= %>` per i contenuti utente.
- Token CSRF su tutte le form che modificano lo stato e verifica middleware lato server.
- `helmet` per gli header HTTP di base.
- Segreti e credenziali bootstrap spostati in `.env`, con `.env.example` lasciato come template senza valori reali.

## 4. Before / After

### 4.1 Password hashing
**Prima**
```js
const hashedPassword = md5(password);
```

**Dopo**
```js
const passwordHash = bcrypt.hashSync(password, 12);
```

**Perche**
MD5 non e adatto alla protezione delle password. `bcrypt` introduce salting e costo computazionale.

### 4.2 Query SQL
**Prima**
```js
db.prepare("SELECT * FROM users WHERE username = '" + username + "'").get();
```

**Dopo**
```js
await getAsync('SELECT id, username, password_hash AS passwordHash, role FROM users WHERE username = ?', [username]);
```

**Perche**
I parametri separano dati e codice SQL, eliminando la concatenazione pericolosa.

### 4.3 Access control sui task
**Prima**
```js
db.prepare("SELECT * FROM tasks WHERE id = " + taskId).get();
```

**Dopo**
```js
await getTaskByIdForUser(taskId, req.session.user.id);
```

**Perche**
La risorsa viene letta solo se appartiene all'utente autenticato.

### 4.4 XSS in output
**Prima**
```ejs
<p><em>Note:</em> <%- task.note %></p>
```

**Dopo**
```ejs
<p><em>Note:</em> <%= task.note %></p>
```

**Perche**
`<%= %>` effettua escaping automatico e impedisce l'esecuzione di HTML/JS iniettato.

### 4.5 CSRF
**Prima**
```html
<form method="POST" action="/tasks/<%= task.id %>/delete">
```

**Dopo**
```html
<input type="hidden" name="_csrf" value="<%= csrfToken %>">
```

**Perche**
Il token lega la richiesta alla sessione e riduce il rischio di richieste forgiate da siti terzi.

### 4.6 Cookie flags della sessione
**Prima**
```js
app.use(session({
	secret: 'supersegreto123',
	resave: false,
	saveUninitialized: true,
	cookie: {
		maxAge: 1000 * 60 * 60 * 24
	}
}));
```

**Dopo**
```js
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
```

**Perche**
I flag riducono la superficie di furto o abuso del cookie di sessione e rendono il comportamento piu sicuro in produzione.

### 4.7 Rate limiting sul login
**Prima**
```js
app.post('/login', (req, res) => {
```

**Dopo**
```js
router.post('/login', loginRateLimiter, async (req, res, next) => {
```

**Perche**
Il rate limiting rende piu costoso il brute force e limita l'uso automatizzato del form di login.

### 4.8 Rigenerazione della sessione dopo login
**Prima**
```js
req.session.user = { id: user.id, username: user.username, role: user.role };
```

**Dopo**
```js
await new Promise((resolve, reject) => {
	req.session.regenerate((err) => {
		if (err) {
			reject(err);
			return;
		}

		resolve();
	});
});

req.session.user = {
	id: user.id,
	username: user.username,
	role: user.role,
};
```

**Perche**
La rigenerazione riduce il rischio di session fixation e separa la sessione anonima da quella autenticata.

### 4.9 Check ruolo admin sulle route
**Prima**
```js
app.get('/admin/users/:id', (req, res) => {
	if (!req.session.user) return res.redirect('/login');
```

**Dopo**
```js
router.get('/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
```

**Perche**
Il controllo server-side del ruolo impedisce l'accesso alle funzioni amministrative da parte di utenti non autorizzati.

## 5. Gestione Autenticazione e Autorizzazione

Questa applicazione usa un flusso classico basato su form, sessione server-side e controlli di autorizzazione eseguiti lato server.

### Autenticazione
- La registrazione valida username e password con una allow-list semplice sul formato dell'username.
- Le password non sono salvate in chiaro: la versione sicura usa `bcryptjs` con cost factor 12.
- Il login restituisce un messaggio generico per evitare user enumeration.
- Dopo un login riuscito la sessione viene rigenerata, cosi l'identificatore non e riutilizzabile in modo opportunistico.

### Sessione
- La sessione e mantenuta tramite cookie.
- I flag `httpOnly`, `sameSite` e `secure` in produzione riducono furto e abuso del cookie.
- Il segreto della sessione non e hardcoded nel sorgente ma letto da `.env`.

### Autorizzazione
- Le route dei task non si fidano dell'ID nel path: verificano sempre che il task appartenga all'utente loggato.
- Le route admin sono protette da controllo ruolo server-side con `requireAdmin`.
- La sola presenza dei link nell'interfaccia non concede privilegi: il controllo decisivo avviene nel middleware.

### Snippet chiave
```js
router.post('/login', loginRateLimiter, async (req, res, next) => {
```

```js
await new Promise((resolve, reject) => {
	req.session.regenerate((err) => {
```

```js
router.get('/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
```

```js
const task = await taskModel.getTaskByIdForUser(taskId, req.session.user.id);
```

## 6. Threat Model Summary

### Asset
- Credenziali utente e hash password
- Cookie di sessione e token CSRF
- Task e note degli utenti
- Funzioni amministrative

### Attori
- Visitatore anonimo
- Utente registrato
- Amministratore
- Attaccante esterno che tenta injection, XSS, CSRF, IDOR o brute force

### Trust Boundary
- Browser verso server
- Dati utente verso SQL e template
- Utente normale verso funzionalita admin

### Residual Risk
- Il rate limiting e in memoria e si azzera al restart.
- La sicurezza in produzione dipende dalla corretta valorizzazione delle variabili `.env`.
- Il database resta un asset sensibile e va protetto anche a livello di deploy.

## 7. Appendix IA

### Prompt utilizzato per la generazione della baseline

> "Crea una web app Node.js con Express e SQLite per gestire task personali. 
> Deve avere: registrazione e login utente, CRUD dei task, un pannello admin 
> che mostra tutti gli utenti. Usa sessioni con cookie."

### Commento critico

Il codice generato era funzionante ma presentava diversi difetti di sicurezza
tipici di un output LLM non guidato:

**Scelte crittografiche deboli**: l'IA ha usato MD5 senza salt per le password,
un algoritmo inadatto alla protezione delle credenziali e vulnerabile ad 
attacchi dictionary e rainbow table.

**SQL Injection sistematica**: tutte le query sono state costruite per 
concatenazione diretta dell'input utente, senza alcun uso di prepared 
statements o query parametrizzate.

**Assenza di controlli di autorizzazione**: le route admin non verificavano 
il ruolo lato server, e le route sui task non verificavano la proprietà della 
risorsa — l'IA si è limitata a nascondere elementi nell'interfaccia utente.

**Configurazione insicura per default**: il segreto di sessione era hardcoded
nel sorgente, i cookie erano privi dei flag `httpOnly`, `secure` e `sameSite`,
e le credenziali admin erano scritte in chiaro nel codice.

**Comportamento inatteso**: l'IA ha inserito autonomamente commenti espliciti
del tipo `// VULNERABILITÀ: SQL Injection` direttamente nel codice generato.
Questo non riflette il comportamento reale di un LLM in un contesto di sviluppo
naïve, dove le falle vengono introdotte silenziosamente. Tali commenti sono
stati rimossi manualmente per preservare la correttezza della baseline.

### Prompt di analisi della baseline

> "Vai nella cartella del codice originale e analizza le vulnerabilità."

### Risposta dell'IA (sintesi)

L'analisi ha identificato correttamente le seguenti categorie:
SQL Injection (A03), Cryptographic Failures (A02), Broken Access Control / IDOR (A01),
Security Misconfiguration (A05), Authentication Failures (A07), Stored XSS, CSRF,
e Information Disclosure tramite hash visibili nel pannello admin.

### Commento critico

L'analisi automatica ha coperto tutte le vulnerabilità principali presenti nel codice.
Tuttavia va notato che:

- L'IA ha elencato le vulnerabilità in modo corretto ma **non ha assegnato priorità
	di rischio**, trattando CSRF e SQL Injection sullo stesso piano senza distinguere
	l'impatto reale.
- La voce **Information Disclosure** (hash visibili nel pannello admin) non era
	stata inclusa nella tabella originale del report ed è emersa solo dall'analisi
	diretta del codice — questo ha richiesto un aggiornamento manuale della sezione 2.
- L'IA non ha rilevato il problema di **session fixation** (assenza di
	`req.session.regenerate()` dopo il login), che è stato identificato e corretto
	autonomamente nella versione sicura.

## 8. Consegna

La valutazione del progetto si basa sulla qualita e sulla quantita degli
interventi di sicurezza applicati al codice e sulla capacita di revisione
critica dell'output generato dall'IA, non sulla complessita dell'applicazione.

La consegna finale deve includere:
- una relazione in formato PDF;
- un archivio ZIP con le cartelle `1_Codice_Originale` e `2_Codice_Sicuro`;
- l'eventuale file Markdown di specifica, in questo caso `THREAT_MODEL.md`.
