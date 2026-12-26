import { lookup as dnsLookup } from 'node:dns';
import * as http from 'node:http';
import * as https from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib';

/**
 * Reading a job advertisement from its address.
 *
 * The address comes from whoever is signed in, and this server is the one that
 * opens it, so it only ever opens public web pages: http(s) on the usual
 * ports, named hosts, and only when the address actually connected to is
 * public. That check runs inside the connection's own lookup, on every
 * redirect, so a name cannot resolve to one address for the check and to
 * another for the request.
 *
 * Many job boards refuse automated readers or draw the page with scripts.
 * Those fail as `PostingError`, and the learner is asked to paste the text.
 */

const MAX_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 4;
/** Below this there is no advertisement: a login wall, or an empty shell. */
const MIN_USEFUL_CHARS = 200;
const MAX_CHARS = 6000;

export class PostingError extends Error {
  constructor(readonly code: 'address' | 'unreadable', message: string) {
    super(message);
    this.name = 'PostingError';
  }
}

const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, prefix, 'ipv4');
// Inside 2000::/3, the ranges that tunnel to an IPv4 address or are not routed.
for (const [net, prefix] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) {
  blocked.addSubnet(net, prefix, 'ipv6');
}
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  // Loopback, private, link-local and IPv4-mapped all sit outside 2000::/3.
  if (family === 6) return globalV6.check(address, 'ipv6') && !blocked.check(address, 'ipv6');
  return false;
}

/** The address to open, or a `PostingError` when it is not a public web page. */
export function postingUrl(input: string, base?: URL): URL {
  const typed = input.trim();
  let url: URL;
  try {
    url = base ? new URL(typed, base) : new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`);
  } catch {
    throw new PostingError('address', 'not a URL');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new PostingError('address', 'not a web address');
  if (url.port || url.username || url.password) throw new PostingError('address', 'unusual port or credentials');
  // Job boards have names. Refusing literals also matters for safety: Node
  // never calls the lookup below for them.
  if (isIP(url.hostname.replace(/^\[|\]$/g, '')) || !url.hostname.includes('.')) throw new PostingError('address', 'not a public host');
  // LinkedIn's search screen names the open job in the query; the job's own
  // page is the one a visitor can read.
  if (/(^|\.)linkedin\.com$/.test(url.hostname)) {
    const id = url.searchParams.get('currentJobId');
    if (id && /^\d+$/.test(id)) return new URL(`https://www.linkedin.com/jobs/view/${id}`);
  }
  return url;
}

const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, found) => {
    if (error) return callback(error, '', 0);
    if (!found.length || found.some((entry) => !isPublicAddress(entry.address))) {
      return callback(new PostingError('address', 'not a public address'), '', 0);
    }
    if (options.all) return callback(null, found);
    callback(null, found[0]!.address, found[0]!.family);
  });
};

interface Page { redirect?: string; html?: string }

function getPage(url: URL, signal: AbortSignal): Promise<Page> {
  return new Promise((resolve, reject) => {
    const request = (url.protocol === 'https:' ? https : http).get(url, {
      signal,
      lookup: publicLookup,
      // No shared pool: every connection goes through the lookup above.
      agent: false,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MockioBot/1.0)',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'es,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
      },
    }, (response) => {
      const status = response.statusCode ?? 0;
      const fail = (message: string) => { response.destroy(); reject(new PostingError('unreadable', message)); };
      if (status >= 300 && status < 400 && response.headers.location) {
        response.destroy();
        resolve({ redirect: response.headers.location });
        return;
      }
      if (status !== 200) return fail(`status ${status}`);
      const type = response.headers['content-type'] ?? '';
      if (!/^(text\/html|application\/xhtml\+xml|text\/plain)/i.test(type)) return fail(`content type ${type}`);
      const chunks: Buffer[] = [];
      let size = 0;
      response.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BYTES) return fail('page too large');
        chunks.push(chunk);
      });
      response.on('error', reject);
      response.on('end', () => {
        try {
          resolve({ html: decodeBody(Buffer.concat(chunks), response.headers['content-encoding'], type) });
        } catch (error) {
          reject(error);
        }
      });
    });
    request.on('error', reject);
  });
}

function decodeBody(body: Buffer, encoding: string | undefined, type: string): string {
  // Capped again once unpacked: a small download can hold a very large page.
  const limit = { maxOutputLength: MAX_BYTES };
  const plain =
    encoding === 'gzip' ? gunzipSync(body, limit)
    : encoding === 'br' ? brotliDecompressSync(body, limit)
    : encoding === 'deflate' ? inflateSync(body, limit)
    : body;
  const charset = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /charset=["']?([\w-]+)/i.exec(plain.subarray(0, 2048).toString('latin1'))?.[1] ?? 'utf-8';
  try {
    return new TextDecoder(charset).decode(plain);
  } catch {
    return plain.toString('utf8');
  }
}

/** The advertisement at an address, as text ready for the planner. */
export async function readPosting(input: string): Promise<string> {
  let url = postingUrl(input);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const page = await getPage(url, signal);
      if (page.redirect === undefined) return postingFromHtml(page.html ?? '');
      url = postingUrl(page.redirect, url);
    }
    throw new PostingError('unreadable', 'too many redirects');
  } catch (error) {
    if (error instanceof PostingError) throw error;
    throw new PostingError('unreadable', error instanceof Error ? error.message : 'request failed');
  }
}

/**
 * The advertisement inside a page. Most boards also publish it as schema.org
 * data for search engines, which has the job and none of the menus; the
 * visible text is what is left when they do not.
 */
export function postingFromHtml(html: string): string {
  const described = structuredPosting(html);
  if (described.length >= MIN_USEFUL_CHARS) return described.slice(0, MAX_CHARS);
  const lower = html.toLowerCase();
  const start = lower.indexOf('<main');
  const end = lower.lastIndexOf('</main');
  const main = start >= 0 && end > start ? htmlToText(html.slice(start, end)) : '';
  const text = main.length >= MIN_USEFUL_CHARS ? main : htmlToText(html);
  if (text.length < MIN_USEFUL_CHARS) throw new PostingError('unreadable', 'no text in the page');
  return text.slice(0, MAX_CHARS);
}

function structuredPosting(html: string): string {
  const lower = html.toLowerCase();
  for (let at = lower.indexOf('<script'); at >= 0; at = lower.indexOf('<script', at + 7)) {
    const open = lower.indexOf('>', at);
    const close = open < 0 ? -1 : lower.indexOf('</script', open);
    if (close < 0) break;
    if (lower.slice(at, open).includes('application/ld+json')) {
      try {
        const job = findJob(JSON.parse(html.slice(open + 1, close)), 0);
        if (job) return describeJob(job);
      } catch {
        // Broken data on the page: the visible text still stands.
      }
    }
    at = close;
  }
  return '';
}

function findJob(value: unknown, depth: number): Record<string, unknown> | null {
  if (depth > 4 || !value || typeof value !== 'object') return null;
  if (!Array.isArray(value)) {
    const item = value as Record<string, unknown>;
    if ([item['@type']].flat().includes('JobPosting')) return item;
    return findJob(item['@graph'], depth + 1);
  }
  for (const item of value) {
    const job = findJob(item, depth + 1);
    if (job) return job;
  }
  return null;
}

function describeJob(job: Record<string, unknown>): string {
  const text = (value: unknown) => (typeof value === 'string' ? htmlToText(decodeEntities(value)) : '');
  const company = job['hiringOrganization'];
  const name = company && typeof company === 'object' ? (company as Record<string, unknown>)['name'] : company;
  // Without its description the rest is only a headline.
  const description = text(job['description']);
  return description ? [text(job['title']), text(name), description].filter(Boolean).join('\n') : '';
}

const SKIPPED = new Set(['script', 'style', 'noscript', 'template', 'svg', 'nav', 'header', 'footer', 'head', 'form']);
/** Only these are dropped to the end when never closed: they hold no prose. */
const RAW = new Set(['script', 'style']);
const INLINE = new Set(['a', 'abbr', 'b', 'em', 'font', 'i', 'mark', 'small', 'span', 'strong', 'sub', 'sup', 'u']);

/**
 * Tags out, line breaks kept. One pass with `indexOf`, not regular
 * expressions over the page: the page is a stranger's, and a pattern that
 * backtracks over megabytes of unclosed tags would hold the whole server.
 */
export function htmlToText(html: string): string {
  const lower = html.toLowerCase();
  const unclosed = new Set<string>();
  let out = '';
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    if (open < 0) { out += html.slice(at); break; }
    out += html.slice(at, open);
    if (lower.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4);
      if (end < 0) break;
      at = end + 3;
      continue;
    }
    const name = /^<\/?([a-z][a-z\d]*)/.exec(lower.slice(open, open + 24))?.[1];
    // A "<" in prose, as in "< 5 years".
    if (!name && !lower.startsWith('<!', open)) { out += '<'; at = open + 1; continue; }
    const end = html.indexOf('>', open);
    if (end < 0) break;
    at = end + 1;
    if (name && SKIPPED.has(name) && lower[open + 1] !== '/' && !unclosed.has(name)) {
      const close = lower.indexOf(`</${name}`, at);
      if (close >= 0) at = close;
      else if (RAW.has(name)) break;
      else unclosed.add(name);
    }
    if (!name || !INLINE.has(name)) out += '\n';
  }
  return decodeEntities(out)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', bull: '•', middot: '·', ndash: '–', mdash: '—', hellip: '…',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', euro: '€', iexcl: '¡', iquest: '¿',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', ccedil: 'ç', atilde: 'ã', otilde: 'õ',
  agrave: 'à', egrave: 'è', acirc: 'â', ecirc: 'ê', ocirc: 'ô',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ',
};

function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi, (whole, dec?: string, hex?: string, name?: string) => {
    if (name) return ENTITIES[name] ?? whole;
    const code = dec ? parseInt(dec, 10) : parseInt(hex!, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}
