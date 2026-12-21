import { EXCERPT_PATH } from './excerpt.js';

// Microsoft-inloggningen är en helsidesnavigering och servern skickar
// tillbaka till '/', så hashen (t.ex. '#/utdrag?from=…') går förlorad.
// Utdragets hash sparas därför i sessionStorage före inloggningen och läggs
// tillbaka när appen startar igen.
const STORAGE_KEY = 'ssoReturnHash';

// sessionStorage kan saknas eller kasta (t.ex. privat läge).
function browserSessionStorage() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

// Sparar hashen bara om den är ett utdrag; övriga sidor behöver inte återställas.
export function rememberExcerptHash(hash, storage = browserSessionStorage()) {
  const path = hash.replace(/^#/, '').split('?')[0];
  if (path !== EXCERPT_PATH) return;
  try {
    storage?.setItem(STORAGE_KEY, hash);
  } catch {
    // Går det inte att spara hamnar användaren i kalendern efter inloggningen.
  }
}

// Hämtar och tar bort den sparade hashen, eller null om ingen finns.
export function takeRememberedHash(storage = browserSessionStorage()) {
  try {
    const hash = storage?.getItem(STORAGE_KEY) ?? null;
    storage?.removeItem(STORAGE_KEY);
    return hash;
  } catch {
    return null;
  }
}
