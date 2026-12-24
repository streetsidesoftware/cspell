import { decodeTrieData } from './io/index.ts';
import type { ITrie } from './ITrie.ts';
import { ITrieImpl } from './ITrie.ts';
import type { ParseDictionaryOptions } from './SimpleDictionaryParser.ts';
import { parseDictionary } from './SimpleDictionaryParser.ts';
import { encodeITrieToBTrie } from './TrieBlob/index.ts';
import { gunzip, isGZipped } from './utils/gunzip.ts';
import { measurePerf } from './utils/performance.ts';

export function decodeTrie(raw: string | ArrayBufferView<ArrayBuffer> | Uint8Array<ArrayBuffer>): ITrie {
    const endPerf = measurePerf('decodeTrie');
    const data = decodeTrieData(raw);
    const t = new ITrieImpl(data);
    endPerf();
    return t;
}

export interface FileResource {
    /**
     * The URL of the File
     */
    readonly url: URL;

    /**
     * The contents of the file
     */
    readonly content: string | Uint8Array<ArrayBuffer>;
}

/**
 * Decode the content of a dictionary file into a trie.
 *
 * It accepts `.trie` files, `.btrie` files, and word lists. Content compressed with gzip is detected automatically.
 *
 * Word lists can be UTF-8, or UTF-16 with a byte order marker.
 */
export async function decodeFile(file: FileResource, options?: Partial<ParseDictionaryOptions>): Promise<ITrie> {
    const pathname = file.url.pathname.replace(/\.gz$/, '');
    let content = file.content;
    if (typeof content !== 'string' && isGZipped(content)) {
        content = await gunzip(content);
    }
    if (pathname.endsWith('.trie') || pathname.endsWith('.btrie')) {
        return decodeTrie(content);
    }

    // The byte order marker is removed by `TextDecoder`.
    const textContent =
        typeof content === 'string' ? content : new TextDecoder(detectEncoding(content)).decode(content);

    return parseDictionary(textContent, options);
}

/** Detect the encoding of text from its byte order marker. */
function detectEncoding(data: Uint8Array): 'utf8' | 'utf-16le' | 'utf-16be' {
    if (data[0] === 0xff && data[1] === 0xfe) return 'utf-16le';
    if (data[0] === 0xfe && data[1] === 0xff) return 'utf-16be';
    return 'utf8';
}

export async function convertToBTrie(
    file: FileResource,
    options?: Partial<ParseDictionaryOptions>,
): Promise<FileResource> {
    const trie = await decodeFile(file, options);
    const bTrieData = encodeITrieToBTrie(trie, options);
    const url = new URL(file.url);
    url.pathname = url.pathname.replaceAll(/\.gz$/g, '');
    url.pathname = url.pathname.split('.').slice(0, -1).join('.') + '.btrie';
    return {
        url,
        content: bTrieData,
    };
}
