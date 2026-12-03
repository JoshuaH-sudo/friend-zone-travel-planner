import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** Limits for fetching a pasted link on the server. */
export const SAFE_FETCH_LIMITS = {
  maxRedirects: 3,
  timeoutMs: 10_000,
  maxBytes: 2 * 1024 * 1024,
} as const;

export class UnsafeUrlError extends Error {}

/**
 * The page could not be read. `url` is the last public address reached,
 * after any redirects, so callers can still read hints from it.
 */
export class FetchFailedError extends Error {
  constructor(
    message: string,
    readonly url: string,
  ) {
    super(message);
  }
}

/** IPv4 ranges that must never be fetched: [network, prefix length]. */
const BLOCKED_V4: [string, number][] = [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, cloud metadata
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, broadcast
];

function v4ToInt(ip: string): number {
  return (
    ip.split(".").reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0
  );
}

function isBlockedV4(ip: string): boolean {
  const value = v4ToInt(ip);
  return BLOCKED_V4.some(([network, bits]) => {
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return (value & mask) === (v4ToInt(network) & mask);
  });
}

/** Parse an IPv6 address (any valid form) into 16 bytes, or null. */
export function parseIPv6(ip: string): number[] | null {
  let text = ip.toLowerCase().split("%")[0];
  // A trailing dotted IPv4 part becomes two hex groups.
  const dotted = text.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    if (isIP(dotted[1]) !== 4) return null;
    const n = v4ToInt(dotted[1]);
    text =
      text.slice(0, -dotted[1].length) +
      `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [
    ...head,
    ...Array(halves.length === 2 ? missing : 0).fill("0"),
    ...tail,
  ];
  const bytes: number[] = [];
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
    const value = parseInt(group, 16);
    bytes.push(value >> 8, value & 0xff);
  }
  return bytes;
}

const v4FromBytes = (b: number[]) => b.join(".");

function isBlockedV6(ip: string): boolean {
  const b = parseIPv6(ip);
  if (!b) return true;
  const zeroPrefix = (n: number) => b.slice(0, n).every((x) => x === 0);
  // ::/96 covers ::, ::1 and IPv4-compatible addresses: always refused.
  if (zeroPrefix(12)) return true;
  // IPv4-mapped ::ffff:a.b.c.d
  if (zeroPrefix(10) && b[10] === 0xff && b[11] === 0xff) {
    return isBlockedV4(v4FromBytes(b.slice(12)));
  }
  // NAT64 64:ff9b::/96 embeds an IPv4 address in the last 4 bytes.
  if (
    b[0] === 0x00 &&
    b[1] === 0x64 &&
    b[2] === 0xff &&
    b[3] === 0x9b &&
    b.slice(4, 12).every((x) => x === 0)
  ) {
    return isBlockedV4(v4FromBytes(b.slice(12)));
  }
  // 6to4 2002::/16 embeds an IPv4 address in bytes 2-5.
  if (b[0] === 0x20 && b[1] === 0x02)
    return isBlockedV4(v4FromBytes(b.slice(2, 6)));
  return (
    (b[0] & 0xfe) === 0xfc || // unique local fc00::/7
    (b[0] === 0xfe && (b[1] & 0xc0) === 0x80) || // link-local fe80::/10
    b[0] === 0xff // multicast ff00::/8
  );
}

/** True when an IP address is private, loopback, link-local or reserved. */
export function isBlockedAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isBlockedV4(ip);
  if (version === 6) return isBlockedV6(ip);
  return true;
}

/** Reject anything but a public http(s) URL on the default ports. */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError("Not a valid URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UnsafeUrlError("Only http and https links are allowed");
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError("Links with credentials are not allowed");
  }
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new UnsafeUrlError("Only the default ports are allowed");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host)
    ? [{ address: host }]
    : await lookup(host, { all: true }).catch(() => {
        throw new UnsafeUrlError("Host could not be resolved");
      });
  if (
    addresses.length === 0 ||
    addresses.some(({ address }) => isBlockedAddress(address))
  ) {
    throw new UnsafeUrlError("Private or reserved addresses are not allowed");
  }
  return url;
}

/** Read at most `maxBytes` of a response body as text. */
async function readLimited(response: Response, maxBytes: number) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  await reader.cancel().catch(() => {});
  const bytes = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    const slice = chunk.subarray(0, bytes.length - offset);
    bytes.set(slice, offset);
    offset += slice.length;
    if (offset >= bytes.length) break;
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Fetch a public HTML page with the limits above, checking every redirect
 * target. Returns the final URL and up to `maxBytes` of HTML.
 */
export async function safeFetchHtml(
  raw: string,
): Promise<{ url: string; html: string }> {
  let url = await assertPublicUrl(raw);
  const signal = AbortSignal.timeout(SAFE_FETCH_LIMITS.timeoutMs);
  for (let hop = 0; ; hop++) {
    let response: Response;
    try {
      response = await fetch(url, {
        redirect: "manual",
        signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; FriendZoneTravelPlanner-LinkPreview/1.0)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
    } catch (error) {
      // Network error or timeout.
      throw new FetchFailedError(
        error instanceof Error ? error.message : "Fetch failed",
        url.toString(),
      );
    }
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel().catch(() => {});
      if (hop >= SAFE_FETCH_LIMITS.maxRedirects) {
        // Report the next target: it is only read for hints, never fetched.
        throw new FetchFailedError(
          "Too many redirects",
          new URL(location, url).toString(),
        );
      }
      url = await assertPublicUrl(new URL(location, url).toString());
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw new FetchFailedError(
        `Page returned HTTP ${response.status}`,
        url.toString(),
      );
    }
    const type = response.headers.get("content-type") ?? "";
    if (!/text\/html|application\/xhtml\+xml/i.test(type)) {
      await response.body?.cancel().catch(() => {});
      throw new FetchFailedError("Not an HTML page", url.toString());
    }
    return {
      url: url.toString(),
      html: await readLimited(response, SAFE_FETCH_LIMITS.maxBytes),
    };
  }
}
