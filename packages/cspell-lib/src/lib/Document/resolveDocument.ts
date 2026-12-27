import type { TextEncoding } from 'cspell-io';
import { toFileURL } from 'cspell-io';

import { readTextFile } from '../fileSystem.js';
import type { BufferEncoding } from '../Models/BufferEncoding.js';
import type { TextDocument } from '../Models/TextDocument.js';
import { createTextDocument } from '../Models/TextDocument.js';
import * as Uri from '../util/Uri.js';
import { clean } from '../util/util.js';
import type { Document, DocumentWithText } from './Document.js';

type DocumentEncoding = Extract<BufferEncoding, TextEncoding>;

export function fileToDocument(file: string): Document;
export function fileToDocument(file: string, text: string, languageId?: string, locale?: string): DocumentWithText;
export function fileToDocument(
    file: string,
    text?: string,
    languageId?: string,
    locale?: string,
): Document | DocumentWithText;
export function fileToDocument(
    file: string,
    text?: string,
    languageId?: string,
    locale?: string,
): Document | DocumentWithText {
    return clean({
        uri: Uri.toUri(file).toString(),
        text,
        languageId,
        locale,
    });
}

export async function fileToTextDocument(file: string): Promise<TextDocument> {
    return documentToTextDocument(await resolveDocument(fileToDocument(file)));
}
export function documentToTextDocument(document: DocumentWithText): TextDocument {
    const { uri, text: content, languageId, locale } = document;
    return createTextDocument({ uri, content, languageId, locale });
}

export async function resolveDocumentToTextDocument(doc: Document): Promise<TextDocument> {
    return documentToTextDocument(await resolveDocument(doc));
}

export function resolveDocument(
    document: DocumentWithText | Document,
    encoding?: DocumentEncoding,
): Promise<DocumentWithText> {
    if (isDocumentWithText(document)) return Promise.resolve(document);
    const uri = Uri.toUri(document.uri);
    if (uri.scheme === 'stdin') {
        throw new Error(`Unsupported schema: "${uri.scheme}", open "${uri.toString()}"`);
    }
    if (uri.scheme !== 'file') {
        return readDocument(document.uri, Uri.documentUriToURL(document.uri), encoding);
    }
    const filename = Uri.uriToFilePath(uri);
    return readDocument(Uri.toUri(filename).toString(), toFileURL(filename), encoding);
}

async function readDocument(uri: string, url: URL, encoding?: DocumentEncoding): Promise<DocumentWithText> {
    const text = await readTextFile(url, encoding);
    return { uri, text };
}

function isDocumentWithText(doc: DocumentWithText | Document): doc is DocumentWithText {
    return doc.text !== undefined;
}
