import { promises as fs } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import type { CSpellSettings } from '@cspell/cspell-types';
import { toFileDirURL, urlRelative } from '@cspell/url';
import type { CSpellConfigFile } from 'cspell-config-lib';
import { isCfgArrayNode, MutableCSpellConfigFile } from 'cspell-config-lib';

import { applicationAssert, internalAssert, toError } from '../util/errors.js';

async function fileExists(url: URL): Promise<boolean> {
    if (url.protocol !== 'file:') {
        return false; // Only check file URLs
    }
    try {
        const stats = await fs.stat(url);
        return stats.isFile();
    } catch (e) {
        const err = toError(e);
        if (err.code === 'ENOENT') return false;
        throw e;
    }
}

export async function resolveImports(configFile: CSpellConfigFile, imports: string[]): Promise<string[]> {
    const fromConfigDir = new URL('./', configFile.url);
    const fromCurrentDir = toFileDirURL('./');
    const require = createRequire(fromConfigDir);

    function isPackageName(name: string): boolean {
        try {
            require.resolve(name, { paths: [fileURLToPath(fromConfigDir)] });
            return true;
        } catch {
            return false;
        }
    }

    const _imports: string[] = [];

    for (const imp of imports) {
        const url = new URL(imp, fromCurrentDir);
        if (url.protocol !== 'file:') {
            _imports.push(imp);
            continue;
        }
        if (await fileExists(url)) {
            let rel = urlRelative(fromConfigDir, url);
            if (!(rel.startsWith('./') || rel.startsWith('../'))) {
                rel = './' + rel; // Ensure relative path starts with './' or '../'
            }
            _imports.push(rel);
            continue;
        }

        if (url.protocol !== 'file:') {
            _imports.push(url.href);
            continue;
        }

        if (isPackageName(imp)) {
            _imports.push(imp);
            continue;
        }
        throw new Error(`Cannot resolve import: ${imp}`);
    }

    return _imports;
}

function addImportsToMutableConfigFile(
    configFile: MutableCSpellConfigFile,
    resolvedImports: string[],
    comment: string | undefined,
) {
    let importNode = configFile.getNode('import', []);
    if (!isCfgArrayNode(importNode)) {
        configFile.setValue('import', toImportList(configFile.getValue('import')));
        importNode = configFile.getNode('import', []);
    }
    internalAssert(isCfgArrayNode(importNode), 'The imports must be a list');
    const knownImports = new Set(importNode.value);
    for (const imp of resolvedImports) {
        if (knownImports.has(imp)) continue;
        importNode.push(imp);
    }
    if (comment) {
        configFile.setComment('import', comment);
    }
}

export async function addImportsToConfigFile(
    configFile: CSpellConfigFile,
    imports: string[],
    comment: string | undefined,
): Promise<void> {
    const resolvedImports = await resolveImports(configFile, imports);
    if (configFile instanceof MutableCSpellConfigFile) {
        return addImportsToMutableConfigFile(configFile, resolvedImports, comment);
    }
    const settings = configFile.settings;
    const importNode = toImportList(settings.import);
    if (importNode !== settings.import) {
        settings.import = importNode;
        if (comment) {
            configFile.setComment('import', comment);
        }
    }
    const knownImports = new Set(importNode);
    for (const imp of resolvedImports) {
        if (knownImports.has(imp)) continue;
        importNode.push(imp);
    }
}

export function setConfigFieldValue<K extends keyof CSpellSettings>(
    configFile: CSpellConfigFile,
    key: K,
    value: CSpellSettings[K],
    comment?: string | undefined,
): void {
    configFile.setValue(key, value);
    if (comment !== undefined) {
        configFile.setComment(key, comment);
    }
}

export function addDictionariesToConfigFile(
    configFile: CSpellConfigFile,
    dictionaries: string[],
    comment?: string | undefined,
): void {
    if (configFile instanceof MutableCSpellConfigFile) {
        const found = configFile.getValue('dictionaries');
        let dicts = configFile.getNode('dictionaries', []);
        if (!isCfgArrayNode(dicts)) {
            configFile.setValue('dictionaries', toDictionaryList(found));
            dicts = configFile.getNode('dictionaries', []);
        }
        internalAssert(isCfgArrayNode(dicts), 'The dictionaries must be a list');
        const knownDicts = new Set(dicts.value);
        for (const dict of dictionaries) {
            if (!knownDicts.has(dict)) {
                dicts.push(dict);
                knownDicts.add(dict);
            }
        }
        if (!found && comment) {
            // Set the comment on the field, not the list.
            configFile.setComment('dictionaries', comment);
        }
        return;
    }
    const settings = configFile.settings;
    const dicts = toDictionaryList(settings.dictionaries);
    const knownDicts = new Set(dicts);
    for (const dict of dictionaries) {
        if (!knownDicts.has(dict)) {
            dicts.push(dict);
            knownDicts.add(dict);
        }
    }
    setConfigFieldValue(configFile, 'dictionaries', dicts, comment);
}

/**
 * Get the imports as a list. An empty setting has no imports.
 */
function toImportList(value: unknown): string[] {
    const imports = typeof value === 'string' ? [value] : (value ?? []);
    applicationAssert(Array.isArray(imports), 'The `import` setting must be a string or a list of strings.');
    return imports;
}

/**
 * Get the dictionaries as a list. An empty setting has no dictionaries.
 */
function toDictionaryList(value: unknown): string[] {
    const dictionaries = value ?? [];
    applicationAssert(Array.isArray(dictionaries), 'The `dictionaries` setting must be a list of strings.');
    return dictionaries;
}
