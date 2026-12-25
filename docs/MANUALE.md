# RepUp – Manuale

> Web app progressiva (PWA) per organizzare e registrare ogni allenamento: palestra, corsa, sport, WOD.
> Versione 0.4.0 · dicembre 2026

Indice

1. [Cos'è e cosa fa](#1-cosè-e-cosa-fa)
2. [Avvio rapido per lo sviluppo](#2-avvio-rapido-per-lo-sviluppo)
3. [Pubblicazione e installazione sul telefono](#3-pubblicazione-e-installazione-sul-telefono)
4. [Guida all'uso](#4-guida-alluso)
5. [Architettura](#5-architettura)
6. [Modello dati](#6-modello-dati)
7. [Database degli esercizi](#7-database-degli-esercizi)
8. [Algoritmi](#8-algoritmi)
9. [Scelte progettuali e perché](#9-scelte-progettuali-e-perché)
10. [Limiti noti](#10-limiti-noti)
11. [Roadmap: condivisione e funzioni social](#11-roadmap-condivisione-e-funzioni-social)
12. [Struttura del progetto e comandi](#12-struttura-del-progetto-e-comandi)

---

## 1. Cos'è e cosa fa

RepUp è un'app per organizzare e registrare gli allenamenti di chi fa più di uno sport: il calciatore che va in palestra due volte a settimana, chi fa CrossFit o Hyrox e intanto nuota e pedala. È una **PWA**: si apre dal browser, si
installa sulla schermata Home come un'app nativa, funziona **offline** e **non richiede l'Apple Developer Program**.

| Area | Funzioni |
|---|---|
| **Onboarding** | Nome, sesso, data di nascita, **sport praticati** (scelta multipla), altezza, peso, obiettivo ed esperienza. L'obiettivo imposta il recupero predefinito. |
| **Oggi** | Cosa c'è in programma oggi (anche più sessioni: palestra al mattino, calcio la sera), con *Inizia* o *Registra*. Settimana, allenamenti, tempo e carico. |
| **Piano** | Settimana dell'utente: per ogni giorno una o più sessioni (scheda, sport o intervalli) con ora e luogo facoltativi. Qui stanno anche l'elenco delle schede e degli intervalli. |
| **＋** | Registra un allenamento già fatto, oppure inizia subito: palestra libera, uno dei tuoi sport, una scheda, degli intervalli. |
| **Schede** | Sequenza di blocchi: **esercizi** a serie, **intervalli** (corsa, bici, vogatore), **WOD / circuito** (AMRAP, EMOM, For Time, round) e **sport** (calcio, nuoto…). Salvataggio automatico. |
| **Allenamento** | Serie con recupero e cambio esercizio; cronometro per gli sport; timer dedicato per i WOD con risultato; corse a intervalli. Alla fine: riepilogo, record e **fatica (1–10)**. |
| **Sport** | Palestra, CrossFit, Hyrox, corsa, ciclismo, nuoto, camminata, calcio, basket, pallavolo, tennis, padel, arti marziali, mobilità, altro. Ognuno ha i suoi campi (gol e assist, km e dislivello, vasca e metri, set e punteggio…) e valori calcolati (velocità media, passo). |
| **Luoghi** | Palestra, casa, parco, campo, palazzetto, piscina, strada, pista. Solo palestra e casa hanno l'attrezzatura, che filtra gli esercizi. |
| **Progressi** | Carico settimanale (minuti × fatica) su 8 settimane e confronto con le 4 precedenti, tempo per sport, ultimi 30 giorni, record di carico, peso corporeo. Per ogni esercizio: grafici e storico. |
| **Diario** | Calendario con allenamenti, corse, note e pesate; da un giorno vuoto puoi registrare un allenamento. Peso con BMI e note ricercabili. Lo storico completo è in *Tutti gli allenamenti*. |
| **Esercizi** | Oltre 1000 esercizi con immagini, muscoli e istruzioni. Ricerca in italiano o inglese, filtri, esercizi personalizzati. |
| **Condivisione** | Schede (con tutti i tipi di blocco) e intervalli si condividono con un link. |
| **Account e sincronizzazione** | Accesso con Google o codice via email, sincronizzazione tra dispositivi; funziona anche offline e senza account. |
| **Backup** | Esportazione e importazione di tutti i dati in JSON. |

---|---|
| **Onboarding** | Al primo avvio chiede nome, sesso, data di nascita, altezza, peso, obiettivo ed esperienza. L'obiettivo imposta il recupero predefinito. |
| **Palestre** | Più palestre. Per ognuna: piano settimanale (quali giorni, quale scheda o corsa) e attrezzatura disponibile, usata per filtrare gli esercizi. |
| **Schede** | Elenco di esercizi e, se vuoi, di corse (fartlek o corsa continua) nell'ordine che preferisci. Per ogni esercizio: tipo di registrazione, serie, ripetizioni, peso o durata, recupero (con scelte rapide), note. Le serie si possono segnare come riscaldamento. Salvataggio automatico. |
| **Allenamento** | Spunti ogni serie e parte il timer di recupero, con beep, voce e anteprima della serie successiva. Dopo l'ultima serie di un esercizio, invece del recupero, parte il cronometro del **cambio esercizio**. Le corse della scheda si avviano dalla sessione. I carichi arrivano precompilati dalla progressione. Alla fine: riepilogo, record personali e tempi di cambio. |
| **Esercizi** | Oltre 1000 esercizi con immagini, muscoli e istruzioni (in italiano dove disponibili). Ricerca in italiano o inglese, filtri, esercizi personalizzati con foto. |
| **Progressi** | Per ogni esercizio: grafico di massimale stimato, carico massimo e volume, record, storico delle serie. |
| **Corsa** | **Fartlek** (fasi veloci e lente casuali entro i limiti scelti) o **corsa continua** (ritmo costante), all'aperto o sul tapis roulant. Timer a schermo intero con voce, beep e timeline. |
| **Diario** | Calendario con allenamenti, corse, note e pesate. Grafico del peso corporeo con BMI. Note libere ricercabili. |
| **Condivisione** | Schede e fartlek si condividono con un link: chi lo apre vede l'anteprima e importa. |
| **Account e sincronizzazione** | Accesso con Google (o con un codice via email). I dati vengono salvati nel tuo account e sincronizzati tra i dispositivi. L'app resta pienamente utilizzabile offline e anche senza account. |
| **Backup** | Esportazione e importazione di tutti i dati in JSON. |

---

## 2. Avvio rapido per lo sviluppo

Requisiti: Node.js 20 o superiore (testato con Node 24).

```bash
npm install
npm run dev          # http://localhost:5173 (anche da telefono sulla stessa rete: usa l'IP del PC)
npm test             # test unitari (vitest)
npm run build        # build di produzione in dist/
npm run preview      # serve la build (qui il service worker è attivo)
```

Il service worker, cioè la parte offline, è attivo solo nella build (`build` + `preview`), non in `dev`.

Per attivare account e sincronizzazione crea `.env.local` con `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`: la
procedura completa (Supabase, Google, email) è in [`docs/SUPABASE.md`](SUPABASE.md). Senza questi valori l'app funziona
solo in locale.

---

## 3. Pubblicazione e installazione sul telefono

La cartella `dist/` è un sito statico e si pubblica gratuitamente su qualsiasi hosting statico. **Serve HTTPS** per
installare la PWA e usare service worker, wake lock e condivisione: tutti gli hosting sotto lo offrono.

### Vercel (scelto)

1. Su <https://vercel.com> accedi con GitHub → **Add New → Project** → importa il repository.
2. Lascia le impostazioni rilevate: Framework **Vite**, Build Command `npm run build`, Output Directory `dist`.
3. In **Environment Variables** aggiungi `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (gli stessi valori di
   `.env.local`; senza, l'app funziona ma senza account). Sono lette **al momento della build**: se le cambi, rifai il
   deploy (*Deployments → ··· → Redeploy*).
4. **Deploy.** L'app è su `https://<progetto>.vercel.app`.
5. In Supabase aggiungi `https://<progetto>.vercel.app/**` ai *Redirect URLs* e, se è l'indirizzo principale,
   impostalo come *Site URL* ([SUPABASE.md](SUPABASE.md) §4b).

Da lì ogni push su `main` pubblica una nuova versione; ogni altro ramo o pull request riceve un'anteprima con un
indirizzo suo (da aggiungere ai *Redirect URLs* se vuoi provarci il login, es. `https://*-<utente>.vercel.app/**`).

### Controllo automatico (GitHub Actions)

Il workflow `.github/workflows/ci.yml` esegue test, verifica dei tipi e build a ogni push e pull request. Non
pubblica nulla: serve ad accorgersi subito di un errore, anche prima che Vercel provi a pubblicare.

### In alternativa

- **Netlify / Cloudflare Pages / GitHub Pages:** comando di build `npm run build`, cartella `dist`. Funziona anche in
  una sotto-cartella perché Vite usa `base: './'` e il routing usa l'hash (`#/...`): vedi §9.
- **Manuale:** carica il contenuto di `dist/` su qualsiasi server HTTPS.

### Installazione

- **iPhone:** nessun browser mostra un pulsante "Installa" e Apple non permette ai siti di chiederlo (l'evento
  `beforeinstallprompt` esiste solo su Android e computer). Si installa dal menu: Safari → **Condividi** (su iOS 26 dentro
  il pulsante **≡** o **···** accanto all'indirizzo) → **Aggiungi alla schermata Home** → lascia attivo *Apri come app web* →
  **Aggiungi**. Da iOS 16.4 la stessa voce c'è anche in Chrome, Edge e Firefox (pulsante Condividi nella barra
  dell'indirizzo). I browser interni alle app (Instagram, Gmail, WhatsApp…) non la offrono: apri il link in Safari.
  Aprila sempre dall'icona: solo così i dati sono al sicuro dalla pulizia automatica di Safari e il wake lock funziona.
- **Android / computer (Chrome, Edge):** RepUp mostra il suo pulsante **Installa**; in alternativa menu → *Installa app*.

L'app riconosce il dispositivo e il browser (`lib/install.ts`) e mostra i passi giusti: già nel benvenuto del primo
avvio (è il momento giusto, perché l'app installata ha dati separati da Safari e l'onboarding andrebbe rifatto), poi un invito in cima alla Home, che si
può chiudere (ricompare dopo 30 giorni), e una scheda sempre presente in *Profilo* finché l'app non è installata.
Aperta dall'icona non mostra più nulla. Da un indirizzo `http` (es. l'IP del PC in Wi-Fi) l'icona si aggiunge, ma
offline e schermo acceso funzionano solo dall'indirizzo `https`: l'app lo segnala.

### Aggiornamenti

Quando pubblichi una nuova versione, all'apertura successiva compare il banner *«Nuova versione disponibile»*.
Toccandolo l'app si aggiorna. L'aggiornamento non è automatico, così non si interrompe un allenamento in corso.
L'app cerca una nuova versione all'avvio, ogni volta che torna in primo piano e ogni ora: su iPhone un'app installata
resta sospesa per giorni e altrimenti non se ne accorgerebbe. Il numero di versione è in *Profilo → Crediti*.

---

## 4. Guida all'uso

### Primo avvio

Cinque schermate: benvenuto → chi sei → **che sport pratichi** → misure → obiettivo ed esperienza. Gli sport scelti
compaiono nel pulsante ＋, nel Piano e nelle schede; si cambiano da *Profilo → I miei sport*. Il peso inserito diventa la prima pesata del
diario. L'obiettivo imposta il recupero predefinito (forza 3′, massa 1′30″, dimagrimento 1′, resistenza 45″). Tutto si
cambia poi da *Profilo → Profilo e preferenze*.

### Navigazione

**Oggi · Piano · ＋ · Diario · Progressi.** Il profilo si apre toccando l'avatar in alto a destra.

### Flusso consigliato

1. **Piano → Schede → Nuova scheda:** dai un nome e aggiungi blocchi: *Esercizi*, *Intervalli*, *WOD / circuito*, *Sport*.
2. **Piano → Settimana:** con ＋ su un giorno aggiungi una sessione: una scheda, uno sport (con durata prevista) o degli
   intervalli, con ora e luogo facoltativi. Un giorno può avere più sessioni; i giorni vuoti sono di riposo.
3. **Profilo → I miei luoghi** (facoltativo): palestra, campo, piscina… Palestra e casa hanno l'attrezzatura.
4. Ogni giorno **Oggi** mostra cosa c'è in programma: **Inizia** per farlo con l'app, **Registra** se l'hai già fatto.

### Registrare un allenamento già fatto

*＋ → Registra un allenamento già fatto* (o *Registra* da Oggi o da un giorno del Diario): sport, data, ora, durata,
fatica, luogo e i campi dello sport (per il calcio tipo, minuti giocati, gol, assist, risultato; per il nuoto vasca,
metri e stile…). Velocità media e passo si calcolano da soli. L'allenamento entra nello storico con il segno *registrato*.

### Sport nella sessione

Un blocco sport ha un **cronometro** (Avvia / Pausa / Riprendi) e *Fatto*. Avviarlo fa partire anche l'allenamento.
Dopo *Fatto* compili la durata effettiva e i campi dello sport.

### WOD e circuiti

| Formato | Timer | Risultato |
|---|---|---|
| **AMRAP** | conto alla rovescia, *+1 giro* | giri + ripetizioni in più |
| **EMOM** | conto alla rovescia, beep a ogni minuto, movimenti a rotazione | minuti completati |
| **For Time** | cronometro, tempo limite facoltativo | tempo (o giri se scade il limite) |
| **Round** | cronometro, *+1 giro* fino ai giri previsti | tempo |

I movimenti sono testo libero o esercizi della libreria, con quantità in ripetizioni, metri o calorie e un peso facoltativo.
Allo scadere del tempo il timer si ferma da solo.

### Fatica e carico

Alla fine di ogni allenamento indichi quanto è stato faticoso, da 1 a 10 (si cambia anche dopo, dal dettaglio). Il
**carico** è *minuti × fatica*: permette di confrontare una partita di calcio con una sessione di pesi. In *Progressi* vedi
il carico delle ultime 8 settimane e il confronto con la media delle 4 precedenti: oltre il +30% conviene dosare.

### Durante l'allenamento

- **Preparazione:** ogni allenamento si apre in preparazione. Da una scheda trovi gli esercizi già pronti e puoi
  ritoccare serie e carichi; con l'allenamento libero (*Allenati lo stesso* o *Libero*) si apre subito la scelta degli
  esercizi. La durata parte solo quando premi **Inizia allenamento**, così il tempo passato a prepararti non falsa la
  durata. Se spunti una serie o avvii una corsa prima di premere Inizia, l'allenamento parte da lì.
- I pesi sono **precompilati**: se l'ultima volta hai completato tutte le serie, il carico sale dell'incremento impostato
  (2,5 kg di default). Sotto il nome vedi cosa hai fatto l'ultima volta.
- Tocca **✓** a fine serie: parte il **recupero**. Puoi fare −15 s, +15 s o *Salta*. L'anello diventa ambra negli ultimi
  10 secondi e rosso negli ultimi 3, quando senti tre beep; poi un beep lungo e la voce annuncia la serie successiva.
- Dopo l'**ultima serie di un esercizio** non parte il recupero: ti serve tempo per passare all'attrezzo successivo.
  Parte invece il cronometro viola **Cambio esercizio** e il prossimo esercizio viene evidenziato. Il cambio si chiude
  quando premi *Inizio ▶*, quando tocchi un campo del prossimo esercizio (per esempio per impostare il peso) o quando ne
  spunti una serie. Nel riepilogo vedi quanti cambi hai fatto, la media e il più lungo.
- Le **corse** inserite nella scheda compaiono come blocchi: *▶ Avvia* apre il timer della corsa; alla fine *Torna
  all'allenamento* ti riporta alla sessione, dove il blocco risulta completato.
- Se chiudi l'app o ricarichi la pagina, l'allenamento e il timer riprendono da dove erano.
- **Termina** → riepilogo con durata, serie, volume e **record personali**. Puoi anche aggiornare la scheda con i valori di oggi.

### Serie di riscaldamento

Nell'editor della scheda tocca il numero della serie: diventa **R**. Le serie di riscaldamento non contano nei record,
nel volume e nella progressione.

### Tipi di esercizio

| Tipo | Si registra | Esempi |
|---|---|---|
| Peso × ripetizioni | ripetizioni + kg | panca, squat, lat machine |
| Solo ripetizioni | ripetizioni | trazioni, piegamenti, crunch |
| A tempo | minuti:secondi | plank, stretching, cardio |

Il tipo è dedotto automaticamente (vedi §7) ma si può cambiare per ogni esercizio nella scheda.

### Corsa: fartlek e corsa continua

*Piano → Intervalli → Nuovo fartlek* oppure *Continuo*. Si sceglie l'attività: **corsa**, **bici** o **vogatore** (il
vogatore non ha velocità). Gli intervalli si possono aggiungere a una scheda (*Intervalli*) o mettere nel Piano.

**Corsa continua:** tempo totale, riscaldamento e defaticamento facoltativi e, sul tapis roulant, la velocità.

**Fartlek:**
- **All'aperto:** tempo totale, riscaldamento e defaticamento, durata minima e massima della fase veloce e di quella lenta.
- **Tapis roulant:** in più, i range di velocità della fase lenta e della fase veloce, e l'arrotondamento (0,1 / 0,5 / 1 km/h).

L'**anteprima** mostra la sequenza generata (*🎲 Rigenera* per un'altra). La corsa usa esattamente la sequenza mostrata.
Durante la corsa lo schermo cambia colore (arancio = veloce, blu = lento) e una voce annuncia ogni fase, per esempio
*«Veloce, 12 chilometri orari, per un minuto e 30 secondi»*. Ci sono il conto alla rovescia, la timeline completa, la
pausa e *Salta fase*.

### Diario

- **Calendario:** i pallini indicano allenamento (verde), corsa (blu), nota (giallo) e pesata (viola). Tocca un giorno per
  vedere il dettaglio, registrare il peso, scrivere una nota o registrare un allenamento. *Tutti gli allenamenti* apre lo
  storico completo.
- **Peso:** peso attuale, variazione a 30 giorni, BMI, grafico (tocca per i valori) e lista delle pesate.
- **Note:** tutte le note, con ricerca.

### Condividere una scheda

Nella scheda tocca **⤴**. Si apre il foglio di condivisione del telefono (WhatsApp, Messaggi…); dove non è disponibile,
il link viene copiato. Chi apre il link vede l'anteprima e importa la scheda con un tocco. Gli esercizi personalizzati
viaggiano con la scheda.

### Account

Al primo avvio puoi **accedere con Google** (o con un codice ricevuto via email) oppure usare l'app senza account.
L'accesso si può fare anche dopo, da *Profilo → Account*: i dati già presenti sul telefono vengono associati al tuo
account e caricati online.

- Su un nuovo dispositivo basta accedere: schede, palestre, storico e profilo vengono scaricati e l'onboarding si salta.
- La sincronizzazione è automatica: poco dopo ogni modifica, quando torni online, quando riapri l'app e ogni minuto
  mentre è aperta. *Sincronizza ora* la forza.
- Offline l'app funziona normalmente; le modifiche restano in coda e partono appena c'è rete.
- *Esci* toglie i dati dal dispositivo (restano nell'account). Se un altro account accede sullo stesso telefono, i dati
  del precedente vengono rimossi prima di scaricare i suoi.

### Backup

*Profilo → Esporta backup* scarica un file JSON con tutti i dati. Senza account **fallo regolarmente** e salvalo per
esempio su iCloud Drive: è l'unica copia fuori dal telefono. Con l'account è una copia in più. *Importa…* permette di
**sostituire** tutto o **unire** ai dati esistenti (con l'account, il risultato viene sincronizzato).

---

## 5. Architettura

```
┌───────────────────────────── Browser / PWA ─────────────────────────────┐
│  React 19 + React Router (HashRouter)                                   │
│   pages/  ─ schermate        components/ ─ UI riusabile                 │
│   lib/    ─ logica pura (fartlek, progressione, formati, share, audio)  │
│   hooks/  ─ useNow (timer), useExercises, useProfile                    │
│                         │                                               │
│   db/ Dexie ──► IndexedDB (dati utente, offline, sul dispositivo)       │
│   data/exercises.json (caricato in modo lazy, precache del SW)          │
│                                                                         │
│   sync/ tracker (hook Dexie → coda modifiche) + engine (push/pull)      │
│                         │                                               │
│  Service Worker (Workbox via vite-plugin-pwa)                           │
│   • precache dell'app e del database esercizi → funziona offline        │
│   • cache-first delle immagini esercizi (GitHub raw / wger)             │
└─────────────────────────┬───────────────────────────────────────────────┘
                          │ HTTPS (facoltativo: solo con account)
┌─────────────────────────▼───────────────────────────────────────────────┐
│  Supabase: Auth (Google, codice email) + Postgres                       │
│   tabella records (user_id, tbl, id, data jsonb, updated_at, deleted)   │
│   RLS: ogni utente vede solo le sue righe · RPC push_records            │
└─────────────────────────────────────────────────────────────────────────┘
```

Principi:
- **Logica separata dalla UI.** `lib/fartlek.ts` e `lib/progression.ts` sono funzioni pure e testate (`tests/`).
- **Stato persistente da subito.** Ogni modifica a scheda, sessione o corsa viene scritta subito in IndexedDB. Chiudere
  l'app non fa mai perdere nulla.
- **Local-first.** L'interfaccia legge e scrive solo IndexedDB; la sincronizzazione lavora in background e non blocca
  mai l'uso dell'app (§8, *Sincronizzazione*).
- **Timer basati su timestamp.** Si salva *quando* finisce il recupero (`endsAt`) o *quando* è iniziata la corsa, non un
  contatore. Se il telefono sospende la pagina, alla riapertura il tempo è giusto.

---

## 6. Modello dati

Definito in `src/db/types.ts`, salvato con Dexie in `src/db/db.ts`. Ogni entità ha `id` UUID, `createdAt` e `updatedAt`:
questo prepara una futura sincronizzazione (§11) senza migrazioni.

| Tabella | Contenuto | Note |
|---|---|---|
| `profile` | un solo record `id: 'me'` | dati personali + preferenze; dalla 0.4 `sports[]` e `plan: {weekday, kind: workout\|run\|activity, refId?, sport?, plannedMin?, placeId?, time?}[]` |
| `gyms` | luoghi | `kind` (palestra se assente), `equipment[]`. `schedule` resta solo per la migrazione dalla 0.3 |
| `workouts` | schede (template) | `exercises: {exerciseId, tracking, restSec, sets: {reps, weight, durationSec, warmup}[], run?}[]`. Un blocco di corsa ha `exerciseId: "run:<presetId>"`, `sets: []` e `run: {presetId, preset}`; un blocco sport `exerciseId: "activity:<sport>"` e `activity: {sport, plannedMin, fields, durationSec, timerStartedAt, done}`; un WOD `exerciseId: "wod"` e `wod: {format, minutes, rounds, items[], startedAt, endedAt, result, done}` |
| `sessions` | allenamenti svolti | copia delle serie con `done`/`doneAt`/`target`. `endedAt` vuoto = in corso; `pending` = allenamento preparato ma non ancora iniziato (`startedAt` diventa l'inizio vero quando si preme *Inizia*). `rest` = recupero attivo, `transition` = cambio esercizio attivo, `transitions[]` = cambi registrati (secondi). Dalla 0.4: `rpe` (fatica 1–10), `sport`, `logged` (registrato dopo) |
| `runPresets` | configurazioni di corsa | `type: fartlek\|steady`, modalità, durate, range di durata e velocità, `steadySpeed` |
| `runs` | corse svolte | sequenza di fasi generata, `startedAt`/`pausedAt`/`pausedMs`, completata sì/no; `sessionId`/`blockUid` se avviata da un allenamento |
| `weights` | pesate | una per giorno (`date` YYYY-MM-DD) |
| `notes` | note del diario | per giorno |
| `customExercises` | esercizi creati dall'utente | stessa forma degli esercizi del database, `id` con prefisso `custom-` |

**Perché le schede sono separate dalle palestre.** Lo stesso «Push Day» si usa in più palestre senza duplicarlo. La
palestra contiene solo il calendario, cioè quale scheda in quale giorno.

**Perché la sessione copia le serie della scheda.** Lo storico resta fedele a quello che hai fatto davvero, anche se poi
modifichi o elimini la scheda. `target` conserva l'obiettivo, che serve alla progressione.

**Perché il blocco di corsa copia il preset.** La scheda resta valida anche se il preset viene modificato o eliminato.
All'avvio si usa comunque la versione aggiornata del preset, se esiste ancora. I campi nuovi sono tutti facoltativi,
quindi i dati delle versioni precedenti restano validi senza migrazioni.

**Multisport senza cambiare il database (0.4).** Piano e sport stanno nel profilo, i luoghi riusano la tabella `gyms`
con il campo `kind`, i nuovi blocchi stanno dentro `exercises[]`. Così la tabella `records` di Supabase e il suo controllo
sui nomi delle tabelle restano invariati: **nessuna modifica SQL** per aggiornare. Alla prima apertura della 0.4
(`useMigration` in `App.tsx`) i piani delle palestre diventano il piano unico, con la palestra come luogo, e gli sport
vengono dedotti dai dati (palestra, più corsa se c'erano corse).

**Evoluzione dello schema.** Per cambiare lo schema si aggiunge una nuova `db.version(n).stores(...)` con eventuale
`.upgrade()`. Non si modificano mai le versioni esistenti.

---

## 7. Database degli esercizi

### Fonti

| Fonte | Licenza | Uso |
|---|---|---|
| [free-exercise-db](https://github.com/yuhonas/free-exercise-db) | Pubblico dominio (Unlicense) | base: 897 esercizi con 2 immagini ciascuno, muscoli, attrezzatura, livello, istruzioni |
| [wger](https://wger.de) | CC-BY-SA 4.0 | nomi e descrizioni in italiano + ~135 esercizi assenti nella base |
| `scripts/it-names.mjs` | nostro | ~120 nomi italiani curati degli esercizi più comuni (panca piana, lat machine, stacco…) |

Risultato: **1032 esercizi**, di cui 177 con nome italiano. Gli altri restano in inglese, come d'uso in palestra. La
ricerca funziona in entrambe le lingue e ignora gli accenti.

### Perché non lo scraping di Fitbod

Era la richiesta iniziale, ma abbiamo deciso insieme di evitarlo:
- testi, immagini e video di Fitbod sono protetti da copyright e i termini d'uso vietano l'estrazione automatica. Per
  un'app personale il rischio è basso, ma diventa un problema se un giorno la pubblichi o la condividi;
- il sito di Fitbod è un'applicazione JavaScript che cambia spesso: uno scraper si romperebbe facilmente;
- le fonti aperte offrono più esercizi, con immagini riutilizzabili legalmente.

### Lo script di import (`npm run import:exercises`)

`scripts/import-exercises.mjs` è il nostro «scraper», ma su API e dataset aperti:

1. scarica free-exercise-db (un JSON) e tutte le pagine dell'API wger (`/api/v2/exerciseinfo/`, 200 per pagina, con una
   breve pausa tra le richieste);
2. salva tutto in `scripts/.cache/`: le esecuzioni successive non riscaricano. Con `-- --fresh` riscarica;
3. applica i nomi curati, che hanno la precedenza;
4. **abbina wger a free-exercise-db con matching fuzzy**: normalizza i nomi (minuscole, sinonimi come
   `dumbbells→dumbbell`, `benchpress→bench press`, `pull-up→pull up`, plurali), poi calcola la similarità di Jaccard tra
   gli insiemi di parole. Le corrispondenze esatte erano solo 13, quindi il fuzzy matching era indispensabile:
   - similarità ≥ 0,75 → stesso esercizio: si prendono nome e descrizione italiani;
   - tra 0,5 e 0,75 → probabile duplicato: si scarta;
   - sotto 0,5 → esercizio nuovo: si aggiunge, se ha un'immagine o una traduzione italiana (gli esercizi wger senza
     nessuna delle due sono spesso incompleti);
5. mappa muscoli e attrezzatura wger sul vocabolario di free-exercise-db;
6. deduce il **tipo di registrazione**: stretching e cardio → a tempo; `force: static` (plank) → a tempo; corpo libero,
   elastici e fitball → solo ripetizioni; tutto il resto → peso × ripetizioni;
7. scrive `src/data/exercises.json` (~1 MB, ~215 KB compresso).

Per aggiungere un nome italiano: modifica `scripts/it-names.mjs` (chiave = nome inglese esatto) e rilancia lo script.

### Immagini

Non sono incluse nel pacchetto, per non pesare ~150 MB: si caricano da GitHub o da wger la prima volta che le vedi. Il
service worker le tiene in cache (strategia *cache-first*, fino a 2000 immagini per un anno), quindi dopo la prima
visualizzazione funzionano offline. Il dettaglio dell'esercizio alterna le due immagini (posizione iniziale e finale)
come una piccola animazione.

---

## 8. Algoritmi

### Progressione dei carichi (`lib/progression.ts`)

Usiamo la **doppia progressione**, semplice e collaudata:

- quando avvii una scheda, per ogni esercizio si cerca l'ultima sessione conclusa in cui l'hai fatto;
- se **tutte** le serie allenanti sono state completate raggiungendo le ripetizioni obiettivo → carico + incremento
  (2,5 kg di default, modificabile nel profilo);
- altrimenti → stesso carico dell'ultima volta (non quello della scheda: conta cosa hai fatto davvero);
- per gli esercizi a ripetizioni si propone +1 ripetizione, per quelli a tempo +5″;
- le serie di riscaldamento non vengono mai toccate.

**Record personali:** carico massimo, **1RM stimato** con la formula di Epley `peso × (1 + reps/30)`, ripetizioni
massime, volume per sessione. A fine allenamento si confrontano con lo storico precedente.

**Perché non un algoritmo «alla Fitbod».** Fitbod usa modelli di recupero muscolare basati su moltissimi dati. Con dati
di un solo utente, una regola trasparente e prevedibile funziona meglio: sai sempre perché l'app ti propone un carico.

### Generatore fartlek (`lib/fartlek.ts`)

```
totale = riscaldamento + [ VELOCE, LENTO, VELOCE, LENTO, … ] + defaticamento
```

1. Riscaldamento e defaticamento sono fasi lente fisse, comprese nel totale. Se valgono 0, mancano.
2. La parte centrale parte con una fase **veloce** e alterna. Ogni durata è casuale nel range [min, max], a passi di 5″
   (numeri facili da leggere).
3. **Chiusura esatta:** se dopo una fase il tempo rimasto è più corto del minimo della fase successiva, viene assorbito
   dalla fase corrente. Così il totale torna sempre al secondo e non restano fasi «monche» di pochi secondi. È verificato
   dai test su 500 seed diversi.
4. Sul tapis roulant ogni fase ha una **velocità casuale nel suo range**, arrotondata al passo scelto (0,5 km/h di
   default, comodo da impostare sui tasti del tapis). Riscaldamento e defaticamento usano la velocità lenta minima.
5. Il generatore casuale è **deterministico** (mulberry32 con seed): l'anteprima e la corsa usano la stessa sequenza, e i
   test sono riproducibili.

Distanza stimata (solo tapis roulant): somma di velocità × tempo per ogni fase.

### Timer

- **Recupero:** si salva `endsAt` (timestamp di fine) nella sessione. La UI ricalcola `endsAt − adesso` ogni 200 ms. Il
  conto alla rovescia sonoro (3-2-1) parte solo se la pagina è attiva in quel momento: se riapri l'app a recupero già
  scaduto, non suonano beep arretrati.
- **Corsa:** `trascorso = adesso − startedAt − pausedMs` (oppure `pausedAt` se in pausa). *Salta fase* sottrae a
  `pausedMs` il tempo rimanente della fase.

---

### Sincronizzazione (`src/sync/`)

**Tracciamento delle modifiche (`tracker.ts`).** Su ogni tabella Dexie sono installati tre hook (`creating`,
`updating`, `deleting`). A ogni scrittura locale:
- `updatedAt` viene impostato all'istante attuale (anche quando si ripristina un backup vecchio: è l'ultima intenzione
  dell'utente);
- la chiave `tabella/id` finisce in una **coda di modifiche** salvata in `localStorage`, quindi sopravvive alla chiusura.

Non c'è bisogno di toccare il codice delle schermate: qualsiasi `put`, `update` o `delete` viene intercettato.

**Invio (push).** Per ogni chiave in coda si rilegge lo stato *attuale* del record: se esiste si invia, se non esiste
più si invia un'eliminazione (*tombstone*). L'invio va a blocchi di 200 alla funzione SQL `push_records`, che
sovrascrive una riga solo se quella in arrivo ha `updated_at` maggiore. Le chiavi escono dalla coda solo se nel
frattempo non sono state modificate di nuovo.

**Ricezione (pull).** Si scaricano le righe con `server_ts` successivo all'ultimo cursore (meno 60 secondi di margine,
perché una transazione lenta può registrare un'ora "nel passato"; riapplicare una riga è innocuo). Ogni riga viene
applicata solo se più recente della copia locale. La transazione è marcata come *remota*: gli hook la ignorano, così i
dati ricevuti non tornano in coda e non cambiano `updatedAt`.

**Conflitti.** Vince la modifica più recente (*last-write-wins*) per record intero. Per un'app personale, dove di solito
si usa un dispositivo alla volta, è semplice e prevedibile. Il limite: se modifichi la stessa scheda su due dispositivi
offline, vince l'ultima e l'altra modifica si perde. Gli orari sono quelli dei dispositivi, quindi un orologio molto
sbagliato può falsare l'ordine.

**Cambio account.** All'accesso (`prepareForUser`):
- stesso utente dell'ultima volta → niente;
- dispositivo mai collegato → tutto il contenuto locale va in coda e viene "adottato" dall'account;
- dispositivo collegato a un altro account → i dati locali (già salvati nell'account precedente) vengono rimossi.

**Quando sincronizza.** 2,5 s dopo l'ultima modifica, all'evento `online`, quando l'app torna in primo piano e ogni
60 s mentre è visibile. Mai due giri in parallelo.

**Test.** `tests/sync.test.ts` usa `fake-indexeddb` e un finto server con la stessa semantica di `push_records`: coda,
eliminazioni, vince il più recente in entrambe le direzioni, adozione e cambio account. Lo schema SQL è stato provato
con PGlite (Postgres in WebAssembly) simulando lo schema `auth` di Supabase: RLS, permessi, vincoli e
"vince il più recente".

---

## 9. Scelte progettuali e perché

| Scelta | Perché |
|---|---|
| **PWA invece di app nativa** | Nessun costo Apple (99 $/anno), un solo codice per iPhone e Android, aggiornamenti immediati senza revisione. In cambio ci sono alcune limitazioni iOS (§10). |
| **React 19 + TypeScript** | Richiesta tua. TypeScript intercetta molti errori sul modello dati, che qui è il cuore dell'app. |
| **Vite + vite-plugin-pwa** | Build velocissima. Il plugin genera service worker e manifest con Workbox, senza scrivere codice di caching a mano. |
| **IndexedDB con Dexie come base** | Funziona offline in palestra (dove spesso non c'è campo). Dexie aggiunge query, transazioni e `useLiveQuery`, che aggiorna la UI quando i dati cambiano. Il cloud si aggiunge sopra, non lo sostituisce. |
| **Supabase per account e sync** | Postgres vero con sicurezza per riga (RLS), login Google ed email inclusi, piano gratuito generoso. È anche la base giusta per le funzioni social (§11): gruppi, membri e condivisioni sono relazioni, naturali in SQL. Firebase era l'alternativa (Google più semplice da attivare) ma meno adatto a dati relazionali. |
| **Una tabella generica `records` (jsonb)** | Il modello completo vive nel client: il server fa da casella sicura tra i dispositivi. Aggiungere un campo o una tabella non richiede migrazioni sul server (basta aggiornare il vincolo `tbl`). Per le funzioni social si aggiungeranno tabelle relazionali vere accanto a questa. |
| **Login con redirect e PKCE** | Il popup non funziona bene nelle PWA installate. Con PKCE il codice torna come `?code=` nella query string e non disturba l'HashRouter (il flusso "implicit" userebbe l'`#`). |
| **Codice via email oltre a Google** | Su iPhone l'app installata può isolare i dati da Safari e far fallire il ritorno dal login Google: il codice a 6 cifre si digita nell'app e funziona sempre. Un *magic link* invece aprirebbe Safari. |
| **Uscire = togliere i dati dal dispositivo** | Evita che un telefono condiviso mostri i dati dell'account precedente. I dati sono online; se ci sono modifiche non inviate l'app avvisa. |
| **HashRouter (`#/…`)** | Un hosting statico non conosce le rotte dell'app: con l'hash ogni link funziona, anche al refresh e in sotto-cartella, su qualsiasi hosting (Vercel, GitHub Pages…) senza regole di riscrittura. |
| **`base: './'`** | La build funziona in qualsiasi percorso senza riconfigurare. |
| **Database esercizi incluso, caricato lazy** | Offline completo. Il caricamento lazy non rallenta l'avvio: il JSON si carica solo quando serve. |
| **Grafici SVG fatti a mano** | Servivano solo linee semplici: una libreria di grafici avrebbe aggiunto 100+ KB. Il colore della linea (`#86ad17`) è stato validato per contrasto e leggibilità sul fondo scuro. Hanno tooltip al tocco e accanto c'è sempre la lista dei valori. |
| **CSS puro con token per ruolo, tema scuro** | Nessuna dipendenza. I colori hanno nomi di ruolo (`--accent`, `--transition`, `--surface-glass`), non di aspetto: cambiare stile significa toccare solo `:root`. Il tema scuro è più leggibile in palestra e consuma meno sugli schermi OLED. Rispetta le *safe area* dell'iPhone. |
| **Stile RepUp (v0.3)** | Più giovane ed energico ma sempre leggibile: gradiente lime→menta come colore d'azione, titoli in font arrotondato di sistema (SF Pro Rounded su iPhone, nessun font da scaricare), barre in vetro sfocato, tab bar flottante. Le informazioni chiave (piano di oggi, timer, serie) restano in primo piano. |
| **Animazioni "a molla", brevi e motivate** | Principi delle linee guida Apple (skill *apple-design*): ogni animazione risponde a un evento dell'utente e dura meno di mezzo secondo; i numeri scorrono invece di saltare; con *Riduci movimento* attivo le animazioni si spengono e restano colori ed etichette. Le molle sono curve CSS `linear()`, senza librerie. |
| **Riscontri proporzionati all'evento** | Serie fatta = piccolo clic e vibrazione breve; esercizio completato = due note ed etichetta "Fatto"; fine allenamento = arpeggio e coriandoli; record personale = arpeggio più lungo e più coriandoli. Un solo modulo (`lib/feedback.ts`) emette suoni e vibrazioni, così un evento non suona due volte. |
| **Icone Phosphor invece delle emoji** | Le emoji cambiano aspetto da un telefono all'altro e danno un'aria poco professionale. Phosphor (licenza MIT, `@phosphor-icons/react`) offre un unico stile coerente con più pesi: *bold* di base, *fill* per la scheda attiva, *duotone* per le icone grandi. Tutte passano da `components/icons.tsx` con nomi per ruolo (`IWorkout`, `IRun`, `ITimer`…): cambiare un'icona o l'intero set tocca un solo file. Nel bundle finiscono solo le icone usate. |
| **Durate sempre con l'unità** | "1 min 30 s" invece di "1′30″", e "min"/"sec"/"km/h" scritti dentro i campi: era ambiguo se i valori fossero minuti o secondi. |
| **Cambio esercizio separato dal recupero** | Tra le serie dello stesso esercizio serve un recupero a tempo; tra un esercizio e l'altro serve tempo per spostarsi, che varia molto. Per questo si misura (cronometro in avanti) invece di imporlo (conto alla rovescia). |
| **Interfaccia mobile-first** | Pulsanti di almeno 44 px, numeri tabellari, tastiera numerica sui campi (accetta la virgola italiana). |
| **Condivisione via link senza server** | La scheda viene compressa (deflate) e messa nel link stesso. Zero infrastruttura, e il formato `SharePayload` è versionato, quindi riutilizzabile da un futuro backend. |
| **Aggiornamento su richiesta (banner)** | Un aggiornamento automatico potrebbe ricaricare la pagina in mezzo a un allenamento. |
| **Conferme native (`confirm`)** | Semplici e accessibili per le azioni distruttive. Si potranno sostituire con modali personalizzate. |
| **Test sulla logica, non sulla UI** | Fartlek, progressione e ricerca sono le parti dove un bug è subdolo (totali sbagliati, carichi sbagliati). La UI l'ho provata manualmente nel browser. |

---

## 10. Limiti noti

**Limiti di iOS (Safari):**
- **A schermo bloccato JavaScript viene sospeso.** Timer e dati restano corretti grazie ai timestamp, ma **beep e voce non
  suonano** finché lo schermo è spento. Durante allenamento e corsa l'app tiene lo schermo acceso con la *Screen Wake
  Lock API*, se l'app è installata sulla Home. Per la corsa all'aperto conviene tenere il telefono sbloccato (ad esempio
  in fascia da braccio).
- **Niente vibrazione** su iPhone (l'API Vibration non è supportata). Su Android funziona.
- **Niente notifiche programmate locali** senza un server push.
- **Pulizia dei dati:** Safari può cancellare i dati dei siti non usati per 7 giorni, ma **non** quelli delle PWA
  installate sulla Home. L'app chiede comunque l'archiviazione persistente. Il backup resta la vera garanzia.

**Limiti dell'app (v0.1):**
- Sincronizzazione *last-write-wins* per record intero: modifiche alla stessa scheda fatte offline su due dispositivi non
  vengono unite (vince l'ultima).
- Senza `.env.local` / variabili di deploy l'app non mostra l'accesso (funziona solo in locale).
- Le foto degli esercizi personalizzati viaggiano dentro il record (data URL ridotta a 600 px): va bene per poche foto,
  per molte converrebbe Supabase Storage.
- Niente superset o circuiti.
- La corsa all'aperto non usa il GPS (si può aggiungere: §11).
- Le istruzioni sono in inglese per la maggior parte degli esercizi: wger ha poche traduzioni italiane.

---

## 11. Roadmap: condivisione e funzioni social

Hai chiesto di valutare la condivisione di schede tra utenti e funzioni social nella stessa palestra. Ecco cosa c'è già e
come proseguire.

### Già pronto

- Condivisione di schede e fartlek tramite link (§4).
- **Account e sincronizzazione con Supabase** (v0.2): login Google o codice email, dati nel cloud, stessi dati su
  telefono, tablet e PC (§4 *Account*, §8 *Sincronizzazione*, configurazione in `docs/SUPABASE.md`).

Possibili miglioramenti: aggiornamenti in tempo reale con Supabase Realtime invece del controllo ogni minuto; foto su
Supabase Storage; login con Apple.

### Prossimo passo – Social in palestra

Con gli account già attivi, il social si aggiunge con tabelle relazionali accanto a `records`, ognuna con la sua RLS
(per esempio: "vedi le schede di un gruppo solo se sei membro di quel gruppo").

```
gym_groups (id, name, invite_code, owner_id)        ← la "palestra condivisa"
gym_members (group_id, user_id, role)                ← iscritti, con ruolo (membro / trainer)
shared_workouts (id, group_id, author_id, workout)   ← schede pubblicate nel gruppo
activity (id, group_id, user_id, type, payload, at)  ← feed: "Luca ha completato Push Day 🏆 nuovo PR panca"
```

Idee: unirsi con codice invito o QR in palestra; bacheca delle schede del gruppo (anche del personal trainer); feed
attività con reazioni; classifiche settimanali facoltative (allenamenti, volume, km); sfide di gruppo.

**Privacy:** tutto facoltativo e disattivato di default. Peso corporeo e note restano sempre privati.

### Altre idee

Superset e circuiti · GPS per la corsa all'aperto (distanza e ritmo reali) · notifiche push di promemoria · suggerimento
automatico della scheda in base ai muscoli riposati (stile Fitbod) · esportazione su Apple Salute / Google Fit (richiede
un'app nativa o un wrapper come Capacitor).

---

## 12. Struttura del progetto e comandi

```
gym-pwa/
├─ docs/MANUALE.md            ← questo documento
├─ docs/SUPABASE.md           ← configurazione account e sincronizzazione
├─ supabase/migrations/       ← schema SQL (tabella records, RLS, push_records)
├─ .env.example               ← variabili Supabase da copiare in .env.local
├─ scripts/
│  ├─ import-exercises.mjs    ← import/"scraper" del database esercizi
│  └─ it-names.mjs            ← nomi italiani curati
├─ public/                    ← icone PWA (generate da favicon.svg con `npm run icons`)
├─ src/
│  ├─ main.tsx, App.tsx       ← avvio, routing, banner di aggiornamento
│  ├─ styles.css              ← tutto lo stile (variabili CSS in :root)
│  ├─ data/exercises.json     ← database esercizi generato
│  ├─ db/                     ← types.ts (modello), db.ts (Dexie), backup.ts
│  ├─ lib/                    ← fartlek, progression, session, runblock, feedback, install, exercises, share, audio, wakelock, format, i18n, profile
│  ├─ sync/                   ← tracker (coda modifiche), engine (push/pull), supabase (client), SyncProvider (React)
│  ├─ hooks/                  ← useNow, useExercises, useProfile, useLocalStorage
│  ├─ components/             ← UI riusabile (Sheet, NumInput, LineChart, Calendar, ExercisePicker, RestTimer, TransitionBar, SessionRunCard, RunPicker, Confetti, InstallCard, icons, Timeline…)
│  └─ pages/                  ← una schermata per file
├─ tests/                     ← vitest: fartlek, progressione, database/ricerca esercizi, sincronizzazione
├─ .github/workflows/ci.yml   ← test e build a ogni push (la pubblicazione la fa Vercel)
└─ vite.config.ts             ← build + configurazione PWA e cache
```

| Comando | Cosa fa |
|---|---|
| `npm run dev` | server di sviluppo con hot reload |
| `npm run build` | controllo dei tipi + build di produzione |
| `npm run preview` | serve la build (per provare offline e installazione) |
| `npm test` | test unitari |
| `npm run import:exercises` | rigenera il database esercizi (`-- --fresh` per riscaricare) |
| `npm run icons` | rigenera le icone da `public/favicon.svg` |

### Crediti

Esercizi e immagini: free-exercise-db (pubblico dominio) e wger.de (CC-BY-SA 4.0, autori indicati per esercizio).
L'attribuzione compare nell'app (*Profilo → Crediti* e nel dettaglio degli esercizi wger).
