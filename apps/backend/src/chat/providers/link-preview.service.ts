import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import { get as httpGet, type IncomingMessage } from 'node:http';
import { get as httpsGet } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { Injectable } from '@nestjs/common';

export interface LinkPreview {
  url: string;
  /** Null when the page could not be read. */
  title: string | null;
  image: string | null;
}

const MAX_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 5_000;

/** Addresses inside the server's own network, which a posted link must not reach. */
const internal = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  internal.addSubnet(network, prefix, 'ipv4');
const publicV6 = new BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');
for (const [network, prefix] of [
  // Ranges that carry an IPv4 address or are not routed on the internet.
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
] as const)
  internal.addSubnet(network, prefix, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return !internal.check(address, 'ipv4');
  return (
    version === 6 &&
    publicV6.check(address, 'ipv6') &&
    !internal.check(address, 'ipv6')
  );
}

/**
 * Resolves a host for the connection itself and refuses internal addresses, so
 * a name cannot pass a check and then resolve to somewhere else.
 */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, '', 0);
    const found = addresses as LookupAddress[];
    if (
      found.length === 0 ||
      found.some(({ address }) => !isPublicAddress(address))
    )
      return callback(new Error('Address is not public'), '', 0);
    if (options.all) return callback(null, found);
    callback(null, found[0].address, found[0].family);
  });
};

function open(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  const host = url.hostname.replace(/^\[|\]$/g, '');
  // An address in the URL is connected to directly, without a lookup.
  if (isIP(host) && !isPublicAddress(host))
    return Promise.reject(new Error('Address is not public'));
  if (url.port || url.username || url.password)
    return Promise.reject(new Error('Unsupported link'));
  const get = url.protocol === 'https:' ? httpsGet : httpGet;
  return new Promise((resolve, reject) => {
    get(
      url,
      {
        lookup: publicLookup,
        signal,
        headers: {
          Accept: 'text/html',
          'Accept-Encoding': 'identity',
          'User-Agent': 'LinkPreview/1.0',
        },
      },
      resolve,
    ).on('error', reject);
  });
}

async function readHtml(response: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of response) {
    chunks.push(chunk as Buffer);
    size += (chunk as Buffer).length;
    if (size >= MAX_BYTES) break;
  }
  const charset =
    /charset=["']?([\w-]+)/i.exec(
      response.headers['content-type'] ?? '',
    )?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(
      Buffer.concat(chunks).subarray(0, 2048).toString('latin1'),
    )?.[1] ??
    'utf-8';
  return new TextDecoder(charset).decode(Buffer.concat(chunks));
}

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeEntities(text: string): string {
  return text.replace(
    /&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w+));/gi,
    (match, decimal?: string, hex?: string, name?: string) => {
      if (name) return entities[name.toLowerCase()] ?? match;
      const code = decimal ? Number(decimal) : parseInt(hex ?? '', 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    },
  );
}

/** Reads the title and image a page declares, Open Graph first. */
export function parsePreview(
  html: string,
  base: URL,
): Pick<LinkPreview, 'title' | 'image'> {
  const meta = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const attributes = new Map(
      [...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(
        (match) => [match[1].toLowerCase(), match[2] ?? match[3]],
      ),
    );
    const name = attributes.get('property') ?? attributes.get('name');
    const content = attributes.get('content');
    if (name && content && !meta.has(name.toLowerCase()))
      meta.set(name.toLowerCase(), decodeEntities(content).trim());
  }
  const titleTag = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1];
  const title =
    meta.get('og:title') || (titleTag && decodeEntities(titleTag).trim());
  const imageUrl = meta.get('og:image') ?? meta.get('twitter:image');
  let image: string | null = null;
  if (imageUrl && URL.canParse(imageUrl, base)) {
    const resolved = new URL(imageUrl, base);
    if (/^https?:$/.test(resolved.protocol)) image = resolved.href;
  }
  return { title: title ? title.slice(0, 200) : null, image };
}

/** 본문에 있는 링크의 제목과 이미지 (기능 명세서 5.8 메시지) */
@Injectable()
export class LinkPreviewService {
  async preview(link: string): Promise<LinkPreview> {
    try {
      const signal = AbortSignal.timeout(TIMEOUT_MS);
      let url = new URL(link);
      for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
        const response = await open(url, signal);
        const { statusCode = 0, headers } = response;
        if (statusCode >= 300 && statusCode < 400 && headers.location) {
          response.destroy();
          url = new URL(headers.location, url);
          if (!/^https?:$/.test(url.protocol)) break;
          continue;
        }
        if (
          statusCode !== 200 ||
          !/^text\/html\b/i.test(headers['content-type'] ?? '')
        ) {
          response.destroy();
          break;
        }
        return { url: link, ...parsePreview(await readHtml(response), url) };
      }
    } catch {
      // A page that cannot be read has no preview; the link still works.
    }
    return { url: link, title: null, image: null };
  }
}
