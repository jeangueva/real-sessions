import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { backendRequest, isBackendPath, type Env } from "../cloudflare/worker.js";
import { fromTrustedProxy } from "../src/proxy.js";
import type { IncomingMessage } from "node:http";

const assets = { fetch: vi.fn(async () => new Response("index.html")) };
const env = (overrides: Partial<Env> = {}): Env => ({
  ASSETS: assets,
  BACKEND_URL: "https://api.example.run.app",
  PROXY_SECRET: "s3cret",
  CANONICAL_HOST: "www.getmockio.com",
  ...overrides,
});

afterEach(() => {
  vi.unstubAllGlobals();
  assets.fetch.mockClear();
});

describe("the Cloudflare Worker", () => {
  it("sends /api and /lti to the backend and everything else to the files", () => {
    expect(isBackendPath("/api/auth/me")).toBe(true);
    expect(isBackendPath("/api/voice")).toBe(true);
    expect(isBackendPath("/lti/launch")).toBe(true);
    expect(isBackendPath("/app/tesis/repaso")).toBe(false);
    expect(isBackendPath("/apiary")).toBe(false);
  });

  it("forwards the visitor's real address and the secret, never the client's own claim", async () => {
    const incoming = new Request("https://www.getmockio.com/api/training/plan?x=1", {
      method: "POST",
      headers: {
        "cf-connecting-ip": "203.0.113.7",
        "x-forwarded-for": "6.6.6.6",
        "x-mockio-proxy": "forged",
        cookie: "rs_identity=abc",
        "content-type": "application/json",
      },
      body: JSON.stringify({ text: "hola" }),
    });
    const out = backendRequest(incoming, env());
    expect(out.url).toBe("https://api.example.run.app/api/training/plan?x=1");
    expect(out.method).toBe("POST");
    expect(out.headers.get("x-forwarded-for")).toBe("203.0.113.7");
    expect(out.headers.get("x-mockio-proxy")).toBe("s3cret");
    expect(out.headers.get("x-forwarded-host")).toBe("www.getmockio.com");
    expect(out.headers.get("cookie")).toBe("rs_identity=abc");
    expect(await out.text()).toBe(JSON.stringify({ text: "hola" }));
  });

  it("serves the app's files for anything that is not the backend", async () => {
    const res = await worker.fetch(new Request("https://www.getmockio.com/app/tesis/repaso"), env());
    expect(await res.text()).toBe("index.html");
    expect(assets.fetch).toHaveBeenCalledOnce();
  });

  it("proxies backend paths with fetch", async () => {
    const upstream = vi.fn(async (request: Request) => new Response(`backend:${new URL(request.url).pathname}`));
    vi.stubGlobal("fetch", upstream);
    const res = await worker.fetch(new Request("https://www.getmockio.com/api/auth/me"), env());
    expect(await res.text()).toBe("backend:/api/auth/me");
    expect(assets.fetch).not.toHaveBeenCalled();
  });

  it("redirects the bare domain to www, keeping the path", async () => {
    const res = await worker.fetch(new Request("https://getmockio.com/app?x=1"), env());
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("https://www.getmockio.com/app?x=1");
  });

  it("answers 503 for the backend before it is configured, instead of failing on an empty URL", async () => {
    const res = await worker.fetch(new Request("https://www.getmockio.com/api/auth/me"), env({ BACKEND_URL: "" }));
    expect(res.status).toBe(503);
  });
});

describe("the backend behind the Worker", () => {
  const req = (address: string, secret?: string) =>
    ({ socket: { remoteAddress: address }, headers: secret ? { "x-mockio-proxy": secret } : {} }) as unknown as IncomingMessage;

  it("serves everyone when no secret is configured", () => {
    expect(fromTrustedProxy(req("198.51.100.1"), {})).toBe(true);
  });

  it("refuses requests that did not come through the Worker", () => {
    const configured = { REALSESSIONS_PROXY_SECRET: "s3cret" };
    expect(fromTrustedProxy(req("198.51.100.1"), configured)).toBe(false);
    expect(fromTrustedProxy(req("198.51.100.1", "wrong"), configured)).toBe(false);
    expect(fromTrustedProxy(req("198.51.100.1", "s3cret"), configured)).toBe(true);
  });

  it("lets the container's own health check through", () => {
    expect(fromTrustedProxy(req("127.0.0.1"), { REALSESSIONS_PROXY_SECRET: "s3cret" })).toBe(true);
  });
});
