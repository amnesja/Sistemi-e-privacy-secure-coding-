# Specifica del Prototipo Sicuro

## Dominio
Task manager web per la gestione di attivita personali.

## Funzionalita implementate
- Registrazione utente
- Login utente
- Logout
- Creazione, visualizzazione, modifica ed eliminazione dei task
- Pannello amministrativo con elenco utenti e task

## Misure di sicurezza applicate
- Password hashate con `bcryptjs`
- Query SQL parametrizzate
- Rate limiting sul login
- Cookie di sessione con `httpOnly`, `sameSite` e `secure` in produzione
- Controlli di ownership sui task
- Controlli di ruolo per gli endpoint admin
- Output EJS escapato
- Protezione CSRF sui form mutanti
- Header di sicurezza con `helmet`
- Segreti caricati da file `.env`

## Documenti associati
- `THREAT_MODEL.md` per il modello di minaccia
- `README_TESTS.md` per i test manuali di verifica

## Obiettivo didattico
Mostrare come una baseline funzionale ma insicura possa essere trasformata in un'applicazione piu robusta tramite secure coding.
