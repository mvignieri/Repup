# Configurare account e sincronizzazione (Supabase + Google)

Servono circa 20 minuti, una volta sola. Alla fine avrai due valori da mettere in `.env.local`
(`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`) e la sincronizzazione funzionerà. Senza questi valori l'app continua a
funzionare solo in locale, come prima.

Le voci di menu indicate possono cambiare leggermente nel tempo: se non trovi un nome esatto, cerca quello più simile.

---

## 1. Crea il progetto Supabase

1. Vai su <https://supabase.com>, registrati (anche con GitHub) e crea un **New project**.
2. Nome: `gymlog`. Regione: una europea (es. *Frankfurt*). Genera una password per il database e salvala in un
   password manager: all'app non serve, ma ti servirà per amministrare il database.
3. Piano **Free**. Attendi un paio di minuti che il progetto sia pronto.

## 2. Crea la tabella

1. Nel progetto apri **SQL Editor → New query**.
2. Incolla tutto il contenuto di [`supabase/migrations/0001_records.sql`](../supabase/migrations/0001_records.sql) e
   premi **Run**. Deve comparire "Success". Lo script si può rieseguire senza danni.

Lo script crea la tabella `records`, attiva le regole di sicurezza (ogni utente vede solo i suoi dati) e la funzione
`push_records` usata dall'app per inviare le modifiche.

## 3. Copia URL e chiave nell'app

1. Apri **Project Settings → API** (o **API Keys**).
2. Copia **Project URL** e la chiave **anon / public** (nei progetti nuovi si chiama *publishable key*,
   `sb_publishable_…`). **Non usare mai** la chiave `service_role` / *secret*: darebbe accesso a tutto il database.
3. Nel progetto crea il file `.env.local` (puoi copiare `.env.example`):

   ```
   VITE_SUPABASE_URL=https://abcdefghijkl.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...   (oppure sb_publishable_...)
   ```

   `.env.local` è escluso da git. La chiave anon è comunque pubblica per definizione: finisce nel codice dell'app ed è
   la RLS del database a proteggere i dati.

## 4. Attiva il login con Google

### 4a. Su Google Cloud

1. Vai su <https://console.cloud.google.com>, crea un progetto (es. `gymlog`).
2. **API e servizi → Schermata di consenso OAuth** (o *Google Auth Platform → Branding*):
   - tipo di utente **Esterno**;
   - nome app `RepUp`, la tua email come supporto e contatto;
   - ambiti: bastano quelli di base (`email`, `profile`, `openid`), che non richiedono la verifica di Google.
   - Finché l'app è in modalità **Test** possono accedere solo gli utenti aggiunti in **Utenti di test**: aggiungi la tua
     email. Quando vuoi aprirla ad altri premi **Pubblica app**.
3. **Credenziali → Crea credenziali → ID client OAuth**:
   - tipo **Applicazione web**;
   - **URI di reindirizzamento autorizzati**: `https://<il-tuo-progetto>.supabase.co/auth/v1/callback`
     (l'indirizzo esatto lo trovi anche nella pagina del provider Google su Supabase, punto 4b).
4. Copia **ID client** e **Client secret**.

### 4b. Su Supabase

1. **Authentication → Sign In / Providers → Google**: attiva, incolla ID client e secret, salva.
2. **Authentication → URL Configuration**:
   - **Site URL**: l'indirizzo pubblico dell'app, es. `https://<progetto>.vercel.app`
     (finché non l'hai pubblicata puoi mettere `http://localhost:5173`).
   - **Redirect URLs**, aggiungi tutti gli indirizzi da cui aprirai l'app:
     ```
     http://localhost:5173/**
     http://localhost:4173/**
     https://<progetto>.vercel.app/**
     ```
     Se provi dal telefono con l'IP del PC aggiungi anche quello, es. `http://192.168.1.20:5173/**`.

   Se un indirizzo manca, dopo il login Supabase ti rimanda al *Site URL* invece che all'app.

## 5. Accesso con codice via email (alternativa a Google)

È utile se il login con Google dovesse dare problemi nell'app installata su iPhone (vedi sotto) o per chi non ha Google.

1. **Authentication → Emails → Templates → Magic Link**: sostituisci il corpo con qualcosa come

   ```html
   <h2>Il tuo codice RepUp</h2>
   <p>Inserisci questo codice nell'app: <strong>{{ .Token }}</strong></p>
   ```

   L'app chiede il **codice**, non usa il link: un link aprirebbe Safari invece dell'app installata.
2. Il server email incluso in Supabase invia **pochi messaggi l'ora** ed è pensato per le prove. Per un uso con più
   persone configura un SMTP tuo (**Authentication → Emails → SMTP Settings**, es. Resend o Brevo, gratuiti per volumi
   piccoli).

## 6. Pubblicazione (Vercel)

Vercel costruisce l'app a ogni push e deve conoscere i due valori: **Project → Settings → Environment Variables**

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Vite li inserisce nel codice **durante la build**: dopo averli aggiunti o cambiati, rifai il deploy
(*Deployments → ··· → Redeploy*). Poi aggiungi l'indirizzo Vercel ai *Redirect URLs* (punto 4b).
I passi completi sono in [MANUALE.md](MANUALE.md) §3.

---

## Da sapere

- **iPhone, app installata sulla Home.** Il login con Google apre la pagina di Google in un browser interno e poi torna
  all'app. Di solito funziona, ma iOS in alcune versioni isola i dati dell'app installata da quelli di Safari: se dopo
  il login l'app non risulta collegata, usa **«Accedi con un codice via email»**, che funziona sempre. In alternativa
  accedi una volta da Safari, prima di aggiungere l'app alla Home.
- **Piano Free di Supabase:** un progetto senza attività per 7 giorni viene messo in pausa. Basta riattivarlo dalla
  dashboard e i dati restano. Per un uso quotidiano non succede.
- **Uscire dall'account** toglie i dati dal dispositivo (restano online). Se ci sono modifiche non ancora inviate, l'app
  avvisa prima.
- **«Cancella tutti i dati»** da Profilo, con account collegato, cancella anche i dati online.
