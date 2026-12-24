import { useState } from 'react';
import { promptInstall, useInstallPlatform } from '../lib/install';
import { IAddHome, IClose, IInstall, IShareIOS } from './icons';

const DISMISS_KEY = 'installHint:dismissed';

/**
 * Spiega come aggiungere RepUp alla schermata Home, con i passi giusti per il dispositivo.
 * - `compact`: invito nella Home, si può chiudere (non ricompare per 30 giorni).
 * - completo: sempre visibile nella pagina Profilo finché l'app non è installata.
 * - `firstRun`: nel benvenuto dell'onboarding. È il momento giusto per installare: l'app sulla Home ha dati separati
 *   da Safari, quindi chi completa l'onboarding nel browser dovrebbe rifarlo dentro l'app. Qui non si può chiudere.
 */
export function InstallCard({ compact = false, firstRun = false }: { compact?: boolean; firstRun?: boolean }) {
  const platform = useInstallPlatform();
  const [dismissed, setDismissed] = useState(() => Number(localStorage.getItem(DISMISS_KEY) ?? 0) > Date.now() - 30 * 86400_000);
  const [open, setOpen] = useState(!compact);

  if (platform === 'installed' || (platform === 'unsupported' && compact)) return null;
  if (compact && dismissed && !firstRun) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setDismissed(true);
  };
  const insecure = !window.isSecureContext;

  return (
    <div className={`card install-card ${compact ? 'compact' : ''}`}>
      <div className="row" style={{ gap: 12 }}>
        <span className="ico lime sm"><IInstall weight="duotone" /></span>
        <div className="grow col" style={{ gap: 0 }}>
          <b>Installa RepUp sul telefono</b>
          <span className="xsmall muted">{firstRun
            ? "Fallo prima di iniziare: l'app sulla Home ha dati separati da Safari, così non dovrai rispondere due volte"
            : "Si apre a schermo intero dall'icona e funziona anche offline"}</span>
        </div>
        {compact && !firstRun && <button className="icon-btn sm" aria-label="Non ora" onClick={dismiss}><IClose /></button>}
      </div>

      {platform === 'prompt' && (
        <button className="btn primary block" onClick={() => void promptInstall()}><IInstall weight="fill" /> Installa</button>
      )}

      {platform !== 'prompt' && compact && !open && (
        <button className="btn block" onClick={() => setOpen(true)}>Mostrami come</button>
      )}

      {platform !== 'prompt' && open && (
        <ol className="install-steps small">
          {platform === 'ios-safari' && <>
            <li>Tocca il pulsante <b>≡</b> (o <b>···</b>) accanto all'indirizzo, poi <b>Condividi</b> <IShareIOS className="accent-text" />. Nelle versioni precedenti di iOS, Condividi è direttamente nella barra in basso.</li>
            <li>Scorri l'elenco e scegli <b>Aggiungi alla schermata Home</b> <IAddHome className="accent-text" />. Se non lo vedi, tocca <b>Mostra altro</b> in fondo.</li>
            <li>Se compare, lascia attivo <b>Apri come app web</b>, poi tocca <b>Aggiungi</b>.</li>
          </>}
          {platform === 'ios-other' && <>
            <li>Tocca <b>Condividi</b> <IShareIOS className="accent-text" /> nella barra dell'indirizzo (in alto a destra in Chrome).</li>
            <li>Scegli <b>Aggiungi alla schermata Home</b> <IAddHome className="accent-text" />, poi <b>Aggiungi</b>.</li>
            <li>Non trovi la voce? Serve iOS 16.4 o successivo: altrimenti apri l'indirizzo in <b>Safari</b>.</li>
          </>}
          {platform === 'ios-inapp' && <>
            <li>Stai usando il browser interno di un'altra app, che non permette l'installazione.</li>
            <li>Apri il menu (<b>···</b> o la bussola) e scegli <b>Apri in Safari</b>, oppure copia l'indirizzo e incollalo in Safari.</li>
            <li>Da Safari: <b>Condividi</b> <IShareIOS className="accent-text" /> → <b>Aggiungi alla schermata Home</b>.</li>
          </>}
          {platform === 'android' && <>
            <li>Apri il menu <b>⋮</b> di Chrome in alto a destra.</li>
            <li>Scegli <b>Installa app</b> (o <b>Aggiungi a schermata Home</b>).</li>
          </>}
          {platform === 'unsupported' && <>
            <li><b>iPhone:</b> Safari → Condividi <IShareIOS /> → «Aggiungi alla schermata Home».</li>
            <li><b>Android:</b> menu ⋮ di Chrome → «Installa app».</li>
            <li><b>Computer:</b> in Chrome o Edge usa l'icona di installazione nella barra dell'indirizzo.</li>
          </>}
        </ol>
      )}

      {insecure && open && (
        <p className="xsmall muted">
          Stai aprendo l'app da un indirizzo <b>http</b>: puoi aggiungere l'icona, ma l'uso offline e lo schermo sempre acceso
          funzionano solo dall'indirizzo <b>https</b> pubblicato (es. Vercel).
        </p>
      )}
    </div>
  );
}
