/* eslint-disable unicorn/text-encoding-identifier-case */
import type { TArrayBufferView } from '../types.js';
import { toUint8Array } from './arrayBuffers.js';

const textEncoder = new TextEncoder();

/**
 * Generates a string of the following format:
 *
 * `data:[mediaType][;charset=<encoding>[;base64],<data>`
 *
 * - `encoding` - defaults to `utf8` for text data
 * @param data
 * @param mediaType - The mediaType is a [MIME](https://developer.mozilla.org/en-US/docs/Web/HTTP/Basics_of_HTTP/MIME_types) type string
 * @param attributes - Additional attributes
 */
export function encodeDataUrl(
    data: string | TArrayBufferView | Uint8Array<ArrayBuffer>,
    mediaType: string,
    attributes?: Iterable<readonly [string, string]> | undefined,
): string {
    if (typeof data === 'string') return encodeString(data, mediaType, attributes);
    const attribs = encodeAttributes(attributes || []);
    return `data:${mediaType}${attribs};base64,${bytesToBase64(toUint8Array(data))}`;
}

export function toDataUrl(
    data: string | TArrayBufferView,
    mediaType: string,
    attributes?: Iterable<[string, string]> | undefined,
): URL {
    return new URL(encodeDataUrl(data, mediaType, attributes));
}

function encodeString(
    data: string,
    mediaType: string | undefined,
    attributes: Iterable<readonly [string, string]> | undefined,
): string {
    mediaType = mediaType || 'text/plain';
    attributes = attributes || [];
    const asUrlComp = encodeURIComponent(data);
    const asBase64 = bytesToBase64(textEncoder.encode(data));
    const useBase64 = asBase64.length < asUrlComp.length - 7;
    const encoded = useBase64 ? asBase64 : asUrlComp;
    // Ensure charset is first.
    const attribMap = new Map([['charset', 'utf-8'] as readonly [string, string], ...attributes]);
    attribMap.set('charset', 'utf-8'); // Make sure it is always `utf-8`.
    const attribs = encodeAttributes(attribMap);
    return `data:${mediaType}${attribs}${useBase64 ? ';base64' : ''},${encoded}`;
}

export interface DecodedDataUrl {
    data: Uint8Array<ArrayBuffer>;
    mediaType: string;
    encoding?: string | undefined;
    attributes: Map<string, string>;
}

function encodeAttributes(attributes: Iterable<readonly [string, string]>): string {
    return [...attributes].map(([key, value]) => `;${key}=${encodeURIComponent(value)}`).join('');
}

const dataUrlRegExHead = /^data:(?<mediaType>[^;,]*)(?<attributes>(?:;[^=]+=[^;,]*)*)(?<base64>;base64)?$/;

export function decodeDataUrl(url: string | URL): DecodedDataUrl {
    url = url.toString();
    // The data can have commas too.
    const endOfHead = url.indexOf(',');
    if (endOfHead < 0) throw new Error('Not a data url');
    const head = url.slice(0, endOfHead);
    const encodedData = url.slice(endOfHead + 1);
    const match = head.match(dataUrlRegExHead);
    if (!match || !match.groups) throw new Error('Not a data url');
    const mediaType = match.groups['mediaType'] || '';
    const rawAttributes = (match.groups['attributes'] || '')
        .split(';')
        .filter((a) => !!a)
        .map((entry) => entry.split('=', 2))
        .map(([key, value]) => [key, decodeURIComponent(value)] as [string, string]);
    const attributes = new Map(rawAttributes);
    const encoding = attributes.get('charset');
    const isBase64 = !!match.groups['base64'];
    const decodedData = decodeURIComponent(encodedData);
    const data = isBase64 ? base64ToBytes(decodedData) : textEncoder.encode(decodedData);
    return { mediaType, data, encoding, attributes };
}

/**
 * Keep only what describes the data, such as `data:text/plain;filename=words.txt`.
 *
 * `;base64` is removed too, because it says how the data was stored in the URL.
 */
export function removeDataFromUrl(url: URL): URL {
    const [head] = url.href.split(',', 1);
    return new URL(head.replace(/;base64$/, ''));
}

/** The first match is used, so `.trie.gz` comes before `.gz`. */
const mimeTypes: readonly (readonly [fileExtension: string, mimeType: string])[] = [
    ['.trie', 'application/vnd.cspell.dictionary+trie'],
    ['.trie.gz', 'application/vnd.cspell.dictionary+trie.gz'],
    ['.btrie', 'application/vnd.cspell.dictionary+btrie'],
    ['.btrie.gz', 'application/vnd.cspell.dictionary+btrie.gz'],
    ['.gz', 'application/gzip'],
    ['.txt', 'text/plain'],
    ['.json', 'application/json'],
    ['.yaml', 'application/x-yaml'],
    ['.yml', 'application/x-yaml'],
    ['.js', 'text/javascript'],
    ['.mjs', 'text/javascript'],
    ['.cjs', 'text/javascript'],
    // There is no registered type for TypeScript. `.ts` is registered as a video format.
    ['.ts', 'application/typescript'],
    ['.mts', 'application/typescript'],
    ['.cts', 'application/typescript'],
    ['.wasm', 'application/wasm'],
];

export function guessMimeType(filename: string): string | undefined {
    return mimeTypes.find(([fileExtension]) => filename.endsWith(fileExtension))?.[1];
}

function bytesToBase64(bytes: Uint8Array<ArrayBuffer>): string {
    // Check the global `Buffer`: a browser doesn't have it.
    if (typeof Buffer !== 'undefined') {
        return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
    }
    let binary = '';
    for (const byte of bytes) {
        binary += String.fromCodePoint(byte);
    }
    return btoa(binary);
}

/** Both `base64` and `base64url` are accepted. */
function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
    if (typeof Buffer !== 'undefined') return Buffer.from(base64, 'base64url');
    const binary = atob(base64.replaceAll('-', '+').replaceAll('_', '/'));
    return Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
}
