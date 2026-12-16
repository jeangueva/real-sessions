import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";

/**
 * The backend behind the Cloudflare Worker.
 *
 * In the hosted setup the browser only ever talks to the Worker on
 * getmockio.com, which serves the site and forwards /api and /lti here. This
 * server still has a public address of its own (the container host gives it
 * one), and anything that reached it directly would skip the Worker — and,
 * with REALSESSIONS_TRUST_PROXY on, could claim any client address and so
 * slip past the rate limits.
 *
 * So the Worker sends a shared secret, and when REALSESSIONS_PROXY_SECRET is
 * set every request must carry it. Unset, nothing changes: local development
 * and single-host deployments work as before. Requests from this machine
 * itself (the container's health check) are always let through.
 */

export const PROXY_HEADER = "x-mockio-proxy";

function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function isLoopback(address: string | undefined): boolean {
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
}

/** Whether this request came through the Worker, when one is required. */
export function fromTrustedProxy(req: IncomingMessage, env: NodeJS.ProcessEnv = process.env): boolean {
  const expected = env.REALSESSIONS_PROXY_SECRET?.trim();
  if (!expected) return true;
  if (isLoopback(req.socket?.remoteAddress)) return true;
  const header = req.headers[PROXY_HEADER];
  const given = Array.isArray(header) ? header[0] : header;
  return typeof given === "string" && sameSecret(given, expected);
}
