/**
 * Installazione della PWA sulla schermata Home.
 *
 * iPhone/iPad: nessun browser mostra un pulsante "Installa" e i siti non possono chiederlo
 * (l'evento beforeinstallprompt non esiste su iOS). L'unica strada è il menu Condividi →
 * «Aggiungi alla schermata Home», disponibile in Safari e, da iOS 16.4, anche in Chrome, Edge e Firefox.
 * I browser interni alle app (Instagram, Facebook, Gmail…) non lo offrono: bisogna aprire il link in Safari.
 *
 * Android e desktop (Chrome/Edge): il browser emette beforeinstallprompt; lo intercettiamo al
 * caricamento e lo usiamo per mostrare il nostro pulsante «Installa».
 */
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallPlatform =
  | 'installed' // già aperta dall'icona sulla Home
  | 'ios-safari' // Safari su iPhone/iPad
  | 'ios-other' // Chrome/Edge/Firefox su iOS (stesso menu Condividi, ma nella barra dell'indirizzo)
  | 'ios-inapp' // browser interno di un'app: va aperta in Safari
  | 'prompt' // Android/desktop con prompt di installazione disponibile
  | 'android' // Android senza prompt (già rifiutato o browser non compatibile): menu del browser
  | 'unsupported';

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Da chiamare all'avvio, prima del render: l'evento arriva presto e una volta sola. */
export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // niente mini-barra automatica: mostriamo il nostro pulsante
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function detectPlatform(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints ?? 0, standalone = isStandalone(), hasPrompt = !!deferred): InstallPlatform {
  if (standalone) return 'installed';
  // iPadOS si presenta come Mac: lo riconosciamo dal touch
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  if (ios) {
    if (/FBAN|FBAV|Instagram|Line\/|GSA\/|Twitter|LinkedInApp|Snapchat|TikTok|WhatsApp|Telegram/i.test(ua)) return 'ios-inapp';
    if (/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) return 'ios-other';
    if (/Safari\//.test(ua)) return 'ios-safari';
    return 'ios-inapp'; // WebView senza "Safari/" nello user agent
  }
  if (hasPrompt) return 'prompt';
  if (/Android/.test(ua)) return 'android';
  return 'unsupported';
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const ev = deferred;
  deferred = null;
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  notify();
  return outcome === 'accepted';
}

export function useInstallPlatform(): InstallPlatform {
  const [p, setP] = useState(() => detectPlatform());
  useEffect(() => {
    const update = () => setP(detectPlatform());
    listeners.add(update);
    const mq = window.matchMedia?.('(display-mode: standalone)');
    mq?.addEventListener?.('change', update);
    return () => {
      listeners.delete(update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);
  return p;
}
