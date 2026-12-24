import { describe, expect, it } from 'vitest';
import { detectPlatform } from '../src/lib/install';

const UA = {
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  iphoneInstagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 361.0.0.35.82',
  ipadDesktopMode: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
};

describe('detectPlatform', () => {
  it('riconosce Safari, Chrome e i browser interni su iPhone', () => {
    expect(detectPlatform(UA.iphoneSafari, 5, false, false)).toBe('ios-safari');
    expect(detectPlatform(UA.iphoneChrome, 5, false, false)).toBe('ios-other');
    expect(detectPlatform(UA.iphoneInstagram, 5, false, false)).toBe('ios-inapp');
  });
  it("riconosce l'iPad che si presenta come Mac", () => {
    expect(detectPlatform(UA.ipadDesktopMode, 5, false, false)).toBe('ios-safari');
    expect(detectPlatform(UA.mac, 0, false, false)).toBe('unsupported');
  });
  it('usa il prompt quando il browser lo offre, altrimenti il menu Android', () => {
    expect(detectPlatform(UA.android, 5, false, true)).toBe('prompt');
    expect(detectPlatform(UA.android, 5, false, false)).toBe('android');
  });
  it("non propone nulla se l'app è già installata", () => {
    expect(detectPlatform(UA.iphoneSafari, 5, true, false)).toBe('installed');
  });
});
