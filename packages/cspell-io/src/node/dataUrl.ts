/* eslint-disable unicorn/text-encoding-identifier-case */
import { Buffer } from 'node:buffer';
import { promises as fs } from 'node:fs';
import * as fsPath from 'node:path';

import { arrayBufferViewToBuffer } from '../common/nodeBuffer.js';
import type { TArrayBufferView } from '../types.js';
import { toFileURL } from './file/url.js';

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
    const buf = arrayBufferViewToBuffer(data);
    return `data:${mediaType}${attribs};base64,${buf.toString('base64url')}`;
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
    const asBase64 = Buffer.from(data).toString('base64url');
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
    const data = isBase64 ? Buffer.from(encodedData, 'base64url') : Buffer.from(decodeURIComponent(encodedData));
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

export async function encodeDataUrlFromFile(
    path: string | URL,
    mediaType?: string,
    attributes?: Iterable<readonly [string, string]> | undefined,
): Promise<string> {
    const url = toFileURL(path);
    const filename = fsPath.basename(url.pathname);
    const guess = guessMimeType(filename);
    mediaType = mediaType || guess?.mimeType || 'text/plain';
    const _attributes = new Map(attributes || []);
    filename && _attributes.set('filename', filename);
    const content = guess?.encoding ? await fs.readFile(url, guess?.encoding) : await fs.readFile(url);
    return encodeDataUrl(content, mediaType, _attributes);
}

export interface GuessMimeTypeResult {
    mimeType: string;
    encoding?: 'utf-8' | undefined;
}

export function guessMimeType(filename: string): GuessMimeTypeResult | undefined {
    if (filename.endsWith('.trie')) return { mimeType: 'application/vnd.cspell.dictionary+trie', encoding: 'utf-8' };
    if (filename.endsWith('.trie.gz')) return { mimeType: 'application/vnd.cspell.dictionary+trie.gz' };
    if (filename.endsWith('.txt')) return { mimeType: 'text/plain', encoding: 'utf-8' };
    if (filename.endsWith('.txt.gz')) return { mimeType: 'application/gzip' };
    if (filename.endsWith('.gz')) return { mimeType: 'application/gzip' };
    if (filename.endsWith('.json')) return { mimeType: 'application/json', encoding: 'utf-8' };
    if (filename.endsWith('.yaml') || filename.endsWith('.yml'))
        return { mimeType: 'application/x-yaml', encoding: 'utf-8' };
    return undefined;
}
