import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import type { CSpellSettings } from '@cspell/cspell-types';
import { cleanUrl, toFileDirURL, toFilePathOrHref, toFileURL, urlRelative } from '@cspell/url';
import type { CSpellConfigFile, CSpellConfigFileReaderWriter } from 'cspell-config-lib';
import { createReaderWriter, cspellConfigFileSchema } from 'cspell-config-lib';
import { defaultConfigFilenames } from 'cspell-lib';

import { console } from '../console.js';
import { ApplicationError, assert, toApplicationError, toError } from '../util/errors.js';
import { addDictionariesToConfigFile, addImportsToConfigFile } from './adjustConfig.js';
import { applyValuesToConfigFile } from './config.js';
import type { CommentConfig } from './constants.js';
import { defaultConfig } from './constants.js';
import type { InitOptions } from './options.js';

export const DEFAULT_CONFIG_FORMAT: NonNullable<InitOptions['format']> = 'yaml';

const schemaRef = cspellConfigFileSchema;

const defaultConfigJson = `\
{
}
`;

const defaultConfigYaml = `
`;

export async function configInit(options: InitOptions): Promise<void> {
    const rw = createReaderWriter();
    const existingConfig = await findExistingConfig(options);
    const importFile = existingConfig && isCodeConfig(existingConfig) ? existingConfig : undefined;
    if (importFile && !hasRequestedChange(options)) return;

    const url = importFile ? determineFileNameURL({}) : (existingConfig ?? determineFileNameURL(options));
    const configFile = await createConfigFile(rw, url);
    const hasSettings = !!importFile || Object.keys(configFile.settings).length > 0;
    try {
        await applyOptionsToConfigFile(configFile, withImportFile(options, importFile), hasSettings);
        await fs.mkdir(new URL('./', configFile.url), { recursive: true });

        if (options.stdout) {
            console.stdoutChannel.write(rw.serialize(configFile));
        } else {
            await rw.writeConfig(configFile);
        }
    } catch (e) {
        if (e instanceof ApplicationError) throw e;
        throw toApplicationError(e, `Failed to initialize config file: ${toError(e).message}`);
    }
}

/**
 * Find the config file cspell would load for the current directory, without looking in parent directories.
 * Specifying the file or its format with an option means the existing config isn't wanted.
 */
async function findExistingConfig(options: InitOptions): Promise<URL | undefined> {
    if (options.config || options.output || options.format) return undefined;
    const cwd = toFileDirURL('./');
    for (const filename of defaultConfigFilenames) {
        const url = new URL(filename, cwd);
        if (await isConfigFile(url)) return url;
    }
    return undefined;
}

async function isConfigFile(url: URL): Promise<boolean> {
    const stats = await fs.stat(url).catch(() => undefined);
    if (!stats?.isFile()) return false;
    return !url.pathname.endsWith('/package.json') || hasCSpellSection(url);
}

async function hasCSpellSection(packageJsonUrl: URL): Promise<boolean> {
    try {
        const pkg = JSON.parse(await fs.readFile(packageJsonUrl, 'utf8'));
        return typeof pkg.cspell === 'object';
    } catch {
        return false;
    }
}

function isCodeConfig(url: URL): boolean {
    return /\.[cm]?[jt]s$/.test(url.pathname);
}

/**
 * A code config can't be edited, so changes are only possible through a new config file.
 */
function hasRequestedChange(options: InitOptions): boolean {
    return !!(options.locale || options.schema || options.import?.length || options.dictionary?.length);
}

function withImportFile(options: InitOptions, importFile: URL | undefined): InitOptions {
    if (!importFile) return options;
    const relativePath = './' + urlRelative(toFileDirURL('./'), importFile);
    return { ...options, import: [relativePath, ...(options.import ?? [])] };
}

async function applyOptionsToConfigFile(
    configFile: CSpellConfigFile,
    options: InitOptions,
    hasSettings: boolean,
): Promise<CSpellConfigFile> {
    const settings: CSpellSettings = {};

    const addComments =
        options.comments ||
        (options.comments === undefined && !options.removeComments && !configFile.url.pathname.endsWith('.json'));

    if (options.comments === false) {
        configFile.removeAllComments();
    }

    if (options.schema ?? !hasSettings) {
        configFile.setSchema(schemaRef);
    }

    if (options.locale) {
        settings.language = options.locale;
    }

    const defaults = hasSettings ? withoutDefaultValues(defaultConfig) : defaultConfig;
    applyValuesToConfigFile(configFile, settings, defaults, addComments);

    if (options.import) {
        await addImportsToConfigFile(
            configFile,
            options.import,
            (addComments && defaultConfig.import?.comment) || undefined,
        );
    }

    if (options.dictionary) {
        addDictionariesToConfigFile(
            configFile,
            options.dictionary,
            (addComments && defaultConfig.dictionaries?.comment) || undefined,
        );
    }

    return configFile;
}

function withoutDefaultValues(config: CommentConfig): CommentConfig {
    return Object.fromEntries(Object.entries(config).map(([key, entry]) => [key, { ...entry, value: undefined }]));
}

function determineFileNameURL(options: InitOptions): URL {
    if (options.config) {
        return configToWritableUrl(options.config);
    }
    const defaultFileName = determineDefaultFileName(options);
    const outputUrl = configToWritableUrl(options.output || defaultFileName);
    const path = outputUrl.pathname;
    if (path.endsWith('.json') || path.endsWith('.jsonc') || path.endsWith('.yaml') || path.endsWith('.yml')) {
        return outputUrl;
    }
    if (/\.{m,c}?{j,t}s$/.test(path)) {
        throw new Error(`Unsupported file extension: ${path}`);
    }
    return new URL(defaultFileName, toFileDirURL(outputUrl));
}

/**
 * Get the URL of the config file to write. Only a local file can be written.
 */
function configToWritableUrl(filename: string): URL {
    const url = parseConfigUrl(filename);
    assert(url.protocol === 'file:', `Config file is readonly: ${cleanUrl(url).href}`);
    return url;
}

function parseConfigUrl(filename: string): URL {
    try {
        const url = toFileURL(filename);
        // Not every file URL is a path on this platform. A host is only allowed on Windows.
        if (url.protocol === 'file:') fileURLToPath(url);
        return url;
    } catch (e) {
        throw toApplicationError(e, `Invalid config file URL: "${filename}"`);
    }
}

function determineDefaultFileName(options: InitOptions): string {
    switch (options.format || DEFAULT_CONFIG_FORMAT) {
        case 'json': {
            return 'cspell.json';
        }
        case 'jsonc': {
            return 'cspell.jsonc';
        }
        case 'yaml': {
            return 'cspell.config.yaml';
        }
        case 'yml': {
            return 'cspell.config.yml';
        }
    }
    throw new Error(`Unsupported format: ${options.format}`);
}

function getDefaultContent(url: URL): string {
    return /\.jsonc?$/.test(url.pathname) ? defaultConfigJson : defaultConfigYaml;
}

async function createConfigFile(rw: CSpellConfigFileReaderWriter, url: URL): Promise<CSpellConfigFile> {
    const content = await fs.readFile(url, 'utf8').catch((e) => {
        const { code, message } = toError(e);
        const isMissing = code === 'ENOENT' || code === 'ENOTDIR';
        if (isMissing && !url.pathname.endsWith('package.json')) return getDefaultContent(url);
        throw toApplicationError(e, `Failed to read config file: ${message}`);
    });

    try {
        const configFile = rw.parse({ url, content });
        // Broken YAML is parsed without an error, but it can't be serialized.
        rw.serialize(configFile);
        return configFile;
    } catch (e) {
        throw toApplicationError(e, `Unable to parse config file: "${toFilePathOrHref(url)}"`);
    }
}
