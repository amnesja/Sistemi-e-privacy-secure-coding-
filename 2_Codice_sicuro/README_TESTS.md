# Test Plan

## Avvio

```bash
cd /home/amnesja/Projects/secure-coding-project/2_Codice_sicuro
npm install
npm start
```

Apri poi `http://localhost:3000`.

## Credenziali iniziali

Le credenziali iniziali dipendono dal file `.env` locale:

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`

Se usi il valore di esempio, l'admin iniziale è:

- username: `admin`
- password: `ChangeMe123!`

## Test funzionali

1. Registrazione utente.
2. Login con utente appena creato.
3. Creazione di un task.
4. Modifica di un task proprio.
5. Visualizzazione del dettaglio del task.
6. Eliminazione del task proprio.
7. Logout e nuovo login.

## Test di sicurezza

### SQL Injection
Prova a usare un input come:

```text
' OR 1=1 --
```

Risultato atteso: login fallito e nessun accesso non autorizzato.

### Broken Access Control / IDOR
1. Accedi con un utente normale.
2. Prova ad aprire o modificare un task di un altro utente cambiando l'ID nell'URL.

Risultato atteso: `404 Task non trovato` oppure accesso negato in base alla route.

### Admin Access
Prova ad aprire `/admin` con un utente non admin.

Risultato atteso: `403 Accesso negato`.

### CSRF
Prova a inviare una richiesta POST senza token `_csrf`.

Risultato atteso: `403 CSRF token non valido`.

### Session Flags
Controlla gli header con:

```bash
curl -I http://localhost:3000
```

Aspettati un cookie di sessione con `HttpOnly` e `SameSite=Lax`.

## Criteri di verifica

Il progetto è considerato funzionante se:

- l'app parte senza errori,
- la registrazione e il login funzionano,
- i task sono visibili solo al proprietario,
- le route admin sono bloccate per gli utenti standard,
- i tentativi banali di SQL injection e CSRF non funzionano,
- gli header di sicurezza sono presenti.
