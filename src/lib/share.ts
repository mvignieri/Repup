import type { CustomExercise, RunPreset, Workout } from '../db/types';

/**
 * Condivisione senza server: il contenuto viene compresso (deflate) e codificato in base64url
 * dentro il link stesso (#/import?d=...). Chi apre il link vede un'anteprima e può importare.
 * È il primo passo verso le funzioni "social": il formato è versionato e riutilizzabile da un futuro backend.
 */
export type SharePayload =
  | { v: 1; type: 'workout'; from?: string; workout: Workout; customExercises: CustomExercise[]; runPresets?: RunPreset[] }
  | { v: 1; type: 'run'; from?: string; preset: RunPreset };

const toB64Url = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (str: string) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encodePayload(p: SharePayload): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(p));
  if ('CompressionStream' in window) return 'z' + toB64Url(await pipe(raw, new CompressionStream('deflate-raw')));
  return 'j' + toB64Url(raw);
}

export async function decodePayload(code: string): Promise<SharePayload> {
  const kind = code[0];
  const bytes = fromB64Url(code.slice(1));
  const raw = kind === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
  const p = JSON.parse(new TextDecoder().decode(raw)) as SharePayload;
  if (p?.v !== 1 || (p.type !== 'workout' && p.type !== 'run')) throw new Error('Link non valido');
  return p;
}

export async function shareLink(p: SharePayload): Promise<string> {
  const code = await encodePayload(p);
  return `${location.origin}${location.pathname}#/import?d=${code}`;
}

/** Usa il foglio di condivisione nativo se c'è, altrimenti copia negli appunti. */
export async function shareOrCopy(title: string, url: string): Promise<'shared' | 'copied'> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text: title, url });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'shared';
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
}
