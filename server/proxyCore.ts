import dns from 'node:dns/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import net from 'node:net';

export interface ProxyHeader {
  key: string;
  value: string;
}

export interface ProxyRequestPayload {
  url: string;
  method?: string;
  headers?: ProxyHeader[] | Record<string, string>;
  body?: string;
}

export interface ProxyResponsePayload {
  status: number;
  statusText: string;
  headers: ProxyHeader[];
  bodyText: string;
  isBase64: boolean;
  contentType: string;
  durationMs: number;
  sizeBytes: number;
}

const ALLOWED_METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'DELETE',
  'PATCH',
  'HEAD',
  'OPTIONS',
]);

const STRIPPED_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'origin',
  'referer',
  'accept-encoding',
]);

const MAX_BODY_BYTES = 2 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 30_000;

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.');
  if (parts.length !== 4) {
    return false;
  }

  const octets = parts.map((part) => Number(part));
  if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
    return false;
  }

  const [a, b] = octets;

  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10
  if (a === 127) return true; // 127.0.0.0/8
  if (a === 169 && b === 254) return true; // 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a >= 224 && a <= 239) return true; // 224.0.0.0/4 (multicast)
  if (a >= 240 && a <= 255) return true; // 240.0.0.0/4 (reserved/broadcast)

  return false;
}

function expandIpv6(ip: string): number[] | null {
  let normalized = ip.toLowerCase();

  const lastColon = normalized.lastIndexOf(':');
  if (lastColon !== -1 && normalized.includes('.')) {
    const ipv4Part = normalized.slice(lastColon + 1);
    if (!net.isIPv4(ipv4Part)) {
      return null;
    }
    const [a, b, c, d] = ipv4Part.split('.').map(Number);
    const high = ((a << 8) | b).toString(16);
    const low = ((c << 8) | d).toString(16);
    normalized = `${normalized.slice(0, lastColon + 1)}${high}:${low}`;
  }

  const doubleColonIndex = normalized.indexOf('::');
  let rawGroups: string[];

  if (doubleColonIndex !== -1) {
    if (normalized.indexOf('::', doubleColonIndex + 2) !== -1) {
      return null;
    }
    const left = normalized.slice(0, doubleColonIndex);
    const right = normalized.slice(doubleColonIndex + 2);
    const leftGroups = left ? left.split(':') : [];
    const rightGroups = right ? right.split(':') : [];
    const missing = 8 - (leftGroups.length + rightGroups.length);
    if (missing < 1) {
      return null;
    }
    rawGroups = [
      ...leftGroups,
      ...Array<string>(missing).fill('0'),
      ...rightGroups,
    ];
  } else {
    rawGroups = normalized.split(':');
  }

  if (rawGroups.length !== 8) {
    return null;
  }

  const groups: number[] = [];
  for (const group of rawGroups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) {
      return null;
    }
    groups.push(Number.parseInt(group, 16));
  }

  return groups;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const groups = expandIpv6(ip);
  if (!groups) {
    return false;
  }

  const isAllZeroPrefix =
    groups[0] === 0 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0;

  // :: (unspecified) and ::1 (loopback)
  if (isAllZeroPrefix && groups[5] === 0 && groups[6] === 0 && (groups[7] === 0 || groups[7] === 1)) {
    return true;
  }

  // fc00::/7 (includes fd00::/8 unique local addresses)
  if ((groups[0] & 0xfe00) === 0xfc00) {
    return true;
  }

  // fe80::/10 (link-local)
  if ((groups[0] & 0xffc0) === 0xfe80) {
    return true;
  }

  // IPv4-mapped IPv6 ::ffff:x.x.x.x
  if (isAllZeroPrefix && groups[5] === 0xffff) {
    const v4 = `${(groups[6] >> 8) & 0xff}.${groups[6] & 0xff}.${(groups[7] >> 8) & 0xff}.${groups[7] & 0xff}`;
    return isPrivateOrReservedIpv4(v4);
  }

  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.trim().replace(/^\[|\]$/g, '').split('%')[0];
  const version = net.isIP(cleaned);

  if (version === 4) {
    return isPrivateOrReservedIpv4(cleaned);
  }
  if (version === 6) {
    return isPrivateOrReservedIpv6(cleaned);
  }
  return false;
}

export async function validateTargetUrl(
  rawUrl: string,
  allowPrivateNetwork: boolean,
): Promise<{ ok: true; url: URL } | { ok: false; status: number; error: string }> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { ok: false, status: 400, error: 'Invalid target URL' };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, status: 400, error: 'Only http and https URLs are allowed' };
  }

  if (!allowPrivateNetwork) {
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    const normalizedHost = host.replace(/\.+$/, '');

    if (
      normalizedHost === 'localhost' ||
      normalizedHost.endsWith('.localhost') ||
      normalizedHost.endsWith('.local') ||
      normalizedHost.endsWith('.internal')
    ) {
      return { ok: false, status: 403, error: 'Blocked private or internal hostname' };
    }

    if (net.isIP(host) !== 0) {
      if (isPrivateOrReservedIp(host)) {
        return { ok: false, status: 403, error: 'Blocked private or internal IP address' };
      }
      return { ok: true, url };
    }

    let resolved: Array<{ address: string; family: number }>;
    try {
      resolved = await dns.lookup(host, { all: true });
    } catch {
      return { ok: false, status: 400, error: 'Could not resolve target hostname' };
    }

    if (resolved.length === 0) {
      return { ok: false, status: 400, error: 'Could not resolve target hostname' };
    }

    for (const record of resolved) {
      if (isPrivateOrReservedIp(record.address)) {
        return { ok: false, status: 403, error: 'Blocked private or internal IP address' };
      }
    }
  }

  return { ok: true, url };
}

function buildSanitizedHeaders(
  rawHeaders: ProxyRequestPayload['headers'],
): Headers {
  const headers = new Headers();
  if (!rawHeaders) {
    return headers;
  }

  const entries: Array<[string, string]> = Array.isArray(rawHeaders)
    ? rawHeaders.map((h) => [h?.key ?? '', h?.value ?? ''])
    : Object.entries(rawHeaders);

  for (const [rawKey, rawValue] of entries) {
    const key = String(rawKey).trim();
    if (!key) {
      continue;
    }
    if (STRIPPED_REQUEST_HEADERS.has(key.toLowerCase())) {
      continue;
    }
    try {
      headers.set(key, String(rawValue ?? ''));
    } catch {
      // Ignore invalid header names or values
    }
  }

  return headers;
}

export async function executeProxyRequest(
  payload: ProxyRequestPayload,
  options: { allowPrivateNetwork: boolean; timeoutMs?: number; fetchImpl?: typeof fetch },
): Promise<{ statusCode: number; body: ProxyResponsePayload | { error: string } }> {
  if (!payload || typeof payload.url !== 'string' || !payload.url.trim()) {
    return { statusCode: 400, body: { error: 'Target URL is required' } };
  }

  const method = (payload.method ?? 'GET').toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    return { statusCode: 400, body: { error: `Unsupported HTTP method: ${method}` } };
  }

  const validation = await validateTargetUrl(payload.url, options.allowPrivateNetwork);
  if (validation.ok === false) {
    return { statusCode: validation.status, body: { error: validation.error } };
  }

  const requestHeaders = buildSanitizedHeaders(payload.headers);
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const requestInit: RequestInit = {
    method,
    headers: requestHeaders,
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  };

  if (method !== 'GET' && method !== 'HEAD' && payload.body !== undefined) {
    requestInit.body = payload.body;
  }

  const start = performance.now();
  try {
    const res = await fetchFn(validation.url.toString(), requestInit);
    const buffer = await res.arrayBuffer();
    const durationMs = Math.round(performance.now() - start);
    const sizeBytes = buffer.byteLength;

    const headers: ProxyHeader[] = [];
    res.headers.forEach((value, key) => {
      headers.push({ key, value });
    });

    const contentType = res.headers.get('content-type') || '';
    const isBase64 = contentType.toLowerCase().startsWith('image/');
    const bodyText = isBase64
      ? Buffer.from(buffer).toString('base64')
      : Buffer.from(buffer).toString('utf-8');

    return {
      statusCode: 200,
      body: {
        status: res.status,
        statusText: res.statusText,
        headers,
        bodyText,
        isBase64,
        contentType,
        durationMs,
        sizeBytes,
      },
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: { error: err instanceof Error ? err.message : 'Proxy request failed' },
    };
  }
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

async function readRequestJson(
  req: IncomingMessage & { body?: unknown },
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; error: string }> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf-8') > MAX_BODY_BYTES) {
        return { ok: false, status: 413, error: 'Request body exceeds 2MB limit' };
      }
      try {
        return { ok: true, data: JSON.parse(req.body) };
      } catch {
        return { ok: false, status: 400, error: 'Invalid JSON request body' };
      }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.byteLength > MAX_BODY_BYTES) {
        return { ok: false, status: 413, error: 'Request body exceeds 2MB limit' };
      }
      try {
        return { ok: true, data: JSON.parse(req.body.toString('utf-8')) };
      } catch {
        return { ok: false, status: 400, error: 'Invalid JSON request body' };
      }
    }
    if (typeof req.body === 'object' && req.body !== null) {
      return { ok: true, data: req.body };
    }
    return { ok: false, status: 400, error: 'Invalid JSON request body' };
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk: Buffer | string) => {
      if (settled) {
        return;
      }
      const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf-8') : chunk;
      totalBytes += buf.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        req.destroy();
        resolve({ ok: false, status: 413, error: 'Request body exceeds 2MB limit' });
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) {
        return;
      }
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf-8');
      if (!raw.trim()) {
        resolve({ ok: false, status: 400, error: 'Empty request body' });
        return;
      }
      try {
        resolve({ ok: true, data: JSON.parse(raw) });
      } catch {
        resolve({ ok: false, status: 400, error: 'Invalid JSON request body' });
      }
    });

    req.on('error', () => {
      if (settled) {
        return;
      }
      settled = true;
      resolve({ ok: false, status: 400, error: 'Failed to read request body' });
    });
  });
}

export async function handleNodeProxyRequest(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
  allowPrivateNetwork: boolean,
): Promise<void> {
  const method = (req.method ?? '').toUpperCase();

  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'POST, OPTIONS');
    res.end();
    return;
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const parsed = await readRequestJson(req);
  if (parsed.ok === false) {
    sendJson(res, parsed.status, { error: parsed.error });
    return;
  }

  if (typeof parsed.data !== 'object' || parsed.data === null || Array.isArray(parsed.data)) {
    sendJson(res, 400, { error: 'Request body must be a JSON object' });
    return;
  }

  const result = await executeProxyRequest(parsed.data as ProxyRequestPayload, {
    allowPrivateNetwork,
  });
  sendJson(res, result.statusCode, result.body);
}
