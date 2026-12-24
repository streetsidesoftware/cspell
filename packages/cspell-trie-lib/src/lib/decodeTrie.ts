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
 * Read a dictionary file and build a trie from its words.
 *
 * The file name in the URL picks the format, ignoring a `.gz` at the end:
 * - `.trie` or `.btrie` - a compiled dictionary.
 * - Anything else - a word list.
 *
 * Compressed content is recognized by the content itself. The name doesn't need to end in `.gz`.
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

    const textContent = typeof content === 'string' ? content : new TextDecoder().decode(content);

    return parseDictionary(textContent, options);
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
