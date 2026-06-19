# 1_Codice_Originale — Baseline Insicura

Applicazione task manager generata simulando l'output di un LLM senza considerazioni di sicurezza.

## Avvio

```bash
npm install
node app.js
# App disponibile su http://localhost:3000
# Admin di default: admin / admin123
```

## ⚠️ Vulnerabilità presenti (Baseline)

Questo codice è **volutamente insicuro** per scopi didattici. Di seguito l'elenco delle vulnerabilità presenti, mappate su OWASP Top 10:

### A01 – Broken Access Control
- `GET /admin/users/:id` e `POST /admin/users/:id/delete` non verificano che l'utente sia admin → privilege escalation verticale
- `GET /tasks/:id`, `POST /tasks/:id/update`, `POST /tasks/:id/delete` non verificano che il task appartenga all'utente loggato → **IDOR** (Insecure Direct Object Reference)

### A02 – Cryptographic Failures
- Le password sono hashate con **MD5** (senza salt), algoritmo crittograficamente compromesso
- Gli hash delle password sono visibili nel pannello admin

### A03 – Injection
- **SQL Injection** in tutti i punti dove l'input utente è concatenato direttamente nelle query SQL:
  - `POST /register` → `WHERE username = '` + input `'`
  - `POST /login` → stessa logica
  - `POST /tasks`, `GET /tasks/:id`, update, delete → concatenazione diretta

### A05 – Security Misconfiguration
- Segreto di sessione hardcoded nel sorgente (`supersegreto123`)
- Credenziali admin hardcoded nel sorgente
- Cookie di sessione senza flag `httpOnly`, `secure`, `sameSite`
- Nessun header di sicurezza HTTP (CSP, HSTS, X-Frame-Options, ecc.)

### A07 – Identification & Authentication Failures
- Nessuna protezione brute force (nessun rate limiting, nessun account lockout)
- Messaggi di errore differenziati tra "utente non trovato" e "password errata" → **User Enumeration**
- Nessun session fixation protection al login

### A07 / XSS – Cross-Site Scripting (Stored)
- Il campo `note` dei task viene renderizzato con `<%- %>` (raw HTML) senza encoding → **XSS Stored**

### A08 – Software and Data Integrity Failures (CSRF)
- Nessun token CSRF sulle form di modifica/cancellazione → **Cross-Site Request Forgery**
