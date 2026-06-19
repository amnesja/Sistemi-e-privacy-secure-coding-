# Threat Model

## Ambito
Applicazione task manager sicura in `2_Codice_sicuro`, inclusi autenticazione, CRUD dei task e viste amministrative.

## Asset
- Credenziali utente e hash delle password
- Cookie di sessione e token CSRF
- Contenuto dei task, incluse note e stato di completamento
- Funzionalita amministrative e azioni di gestione utenti

## Attori
- Visitatore anonimo
- Utente registrato
- Amministratore
- Attaccante esterno che tenta injection, XSS, CSRF, IDOR o brute force

## Punti di ingresso
- `/register`, `/login`, `/logout`
- `/tasks`, `/tasks/:id`, `/tasks/:id/update`, `/tasks/:id/delete`
- `/admin`, `/admin/users/:id`, `/admin/users/:id/delete`

## Boundary di fiducia
- Browser verso server tramite HTTP
- Stato di sessione conservato lato server e riflesso nei cookie
- Input utente che attraversa query SQL, template e handler dei form
- Azioni dell'utente normale che possono raggiungere funzionalita riservate all'admin

## Minacce e mitigazioni

| Minaccia | Scenario di attacco | Impatto | Mitigazione |
| --- | --- | --- | --- |
| SQL Injection | L'attaccante inserisce SQL tramite i form di login, registrazione, creazione task, aggiornamento task o lookup admin per estrarre o alterare dati. | Esposizione delle credenziali, manipolazione dei dati, escalation dei privilegi. | Solo statement parametrizzati; nessuna concatenazione di stringhe nelle query. |
| Broken Access Control / IDOR | Un utente autenticato richiede il task o il record admin di un altro utente cambiando l'ID numerico nell'URL. | Divulgazione o modifica non autorizzata dei dati. | Controlli di ownership sulle route dei task; `requireAdmin` sulle route admin. |
| Brute force / User enumeration | L'attaccante prova ripetutamente i form di login e registrazione per ricavare username validi o indovinare password. | Compromissione degli account, credential stuffing. | Rate limiting sul login, messaggi di errore generici, rigenerazione della sessione dopo il login. |
| Stored XSS | L'attaccante salva payload HTML o script nelle note dei task e attende che la vittima apra la pagina del task. | Furto della sessione, manipolazione dell'interfaccia, azioni malevole nel browser della vittima. | Output EJS escapato con `<%= %>` e nessun rendering raw dei campi note. |
| CSRF | L'attaccante induce la vittima a inviare una richiesta POST forgiata per eliminare o modificare i task. | Modifiche di stato non autorizzate. | Token CSRF in tutti i form mutanti e middleware di verifica lato server. |
| Session hijacking / fixation | L'attaccante riusa o fissa un identificatore di sessione prima del login e prova a mantenerlo dopo l'autenticazione. | Account takeover. | Rigenerazione della sessione dopo il login; flag cookie rafforzati (`httpOnly`, `sameSite`, `secure` in produzione). |
| Information leakage | Hash sensibili o dati admin diventano visibili nell'interfaccia o nei file di configurazione. | Cracking delle password piu semplice, esposizione di dati privilegiati. | Hash password con `bcryptjs`, viste admin riservate, segreti spostati in variabili d'ambiente. |
| Security misconfiguration | La mancanza di header HTTP di hardening facilita clickjacking, MIME sniffing o minori protezioni lato browser. | Superficie di attacco aumentata. | `helmet` abilitato sull'applicazione. |

## Rischi residui
- Le protezioni di sessione e CSRF dipendono dalla corretta configurazione dell'ambiente in produzione.
- Il rate limiting e in memoria e si azzera al riavvio del processo.
- Il contenuto del database resta sensibile e va protetto anche a livello di backup e deploy.
