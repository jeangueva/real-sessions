/**
 * getmockio.com on Cloudflare: the site, and the door to the backend.
 *
 * The web app (web/dist) is served by Cloudflare as static assets, for free,
 * from the edge. Everything the app asks the server for — /api, including the
 * live-voice WebSocket at /api/voice, and the university LMS routes under
 * /lti — is forwarded to the Node backend wherever it runs (BACKEND_URL).
 * Because the browser only ever sees getmockio.com, cookies, sessions and the
 * voice socket work exactly as they did on one server.
 *
 * Two things are added on the way through:
 *   - the visitor's real address (Cloudflare's CF-Connecting-IP), so the
 *     backend's rate limits count people, not this Worker;
 *   - a shared secret (PROXY_SECRET), so the backend can refuse anything that
 *     did not come through here (see src/proxy.ts).
 *
 * Everything else is a file from web/dist, and an unknown path is the app's
 * index.html, so a link like /app/tesis/repaso opens on the right screen.
 */

export interface Env {
  /** The static files, bound by wrangler.jsonc's `assets`. */
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Where the Node backend answers, e.g. https://mockio-api-xxxx.run.app */
  BACKEND_URL: string;
  /** Shared with the backend's REALSESSIONS_PROXY_SECRET. */
  PROXY_SECRET?: string;
  /** The canonical host; requests to any other host of ours are redirected. */
  CANONICAL_HOST?: string;
}

/** The paths the backend answers; everything else is the static app. */
export function isBackendPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/") || pathname === "/lti" || pathname.startsWith("/lti/");
}

/** Headers that describe the hop to this Worker, never forwarded as they are. */
const HOP_HEADERS = ["x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "x-real-ip", "x-mockio-proxy"];

export function backendRequest(request: Request, env: Env): Request {
  const incoming = new URL(request.url);
  const target = new URL(incoming.pathname + incoming.search, env.BACKEND_URL);
  const headers = new Headers(request.headers);
  // Whatever the client sent in these is discarded: they are set here, from
  // what Cloudflare itself knows, or not at all.
  for (const name of HOP_HEADERS) headers.delete(name);
  const visitor = request.headers.get("cf-connecting-ip");
  if (visitor) {
    headers.set("x-forwarded-for", visitor);
    headers.set("x-real-ip", visitor);
  }
  headers.set("x-forwarded-host", incoming.host);
  headers.set("x-forwarded-proto", "https");
  if (env.PROXY_SECRET) headers.set("x-mockio-proxy", env.PROXY_SECRET);
  const method = request.method.toUpperCase();
  const streamed = method !== "GET" && method !== "HEAD";
  return new Request(target.toString(), {
    method,
    headers,
    // GET and HEAD carry no body; streaming the rest keeps uploads (a thesis
    // PDF) from being buffered in the Worker. A streamed body has to say it
    // is one-way ("half" duplex), in Workers and in Node alike.
    body: streamed ? request.body : null,
    ...(streamed ? { duplex: "half" } : {}),
    redirect: "manual",
  } as RequestInit);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // getmockio.com → www.getmockio.com, the address every link and email uses.
    if (env.CANONICAL_HOST && url.hostname !== env.CANONICAL_HOST && url.hostname.endsWith(env.CANONICAL_HOST.replace(/^www\./, ""))) {
      url.hostname = env.CANONICAL_HOST;
      return Response.redirect(url.toString(), 301);
    }

    if (isBackendPath(url.pathname)) {
      if (!env.BACKEND_URL) {
        return new Response(JSON.stringify({ error: "The service is not configured yet." }), {
          status: 503,
          headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        });
      }
      // A WebSocket upgrade passes through as is: returning the backend's
      // 101 response hands the socket straight to the browser.
      return fetch(backendRequest(request, env));
    }

    return env.ASSETS.fetch(request);
  },
};
