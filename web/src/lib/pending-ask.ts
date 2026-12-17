/**
 * What a visitor typed on the public home before signing in.
 *
 * The landing has the same box as the app, but preparing a rehearsal needs an
 * account. So the text waits here, the visitor signs in, and the app's home
 * picks it up and prepares it as if it had been typed there.
 *
 * Session storage: it belongs to this tab and this visit, and it is read once.
 */
const KEY = "mockio:pending-ask";

export function savePendingAsk(text: string): void {
  try {
    sessionStorage.setItem(KEY, text.slice(0, 6000));
  } catch {
    // Storage blocked: the visitor types it again in the app.
  }
}

export function takePendingAsk(): string | null {
  try {
    const text = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return text && text.trim().length >= 3 ? text : null;
  } catch {
    return null;
  }
}
