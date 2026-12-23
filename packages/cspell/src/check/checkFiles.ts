import type { CSpellSettings } from '@cspell/cspell-types';
import { toFileDirURL } from '@cspell/url';
import type { CheckTextInfo, DocumentValidatorOptions } from 'cspell-lib';
import { checkTextDocument, mergeSettings } from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { BaseOptions, LegacyOptions } from '../options.js';
import { fixLegacy } from '../options.js';
import type { RequestConfigLoader } from '../request/index.js';
import { createDefaultRequestContext, createRequestConfigLoader } from '../request/index.js';
import { ConfigReadError, toError } from '../util/errors.js';
import { fileInfoToDocument, readFileInfo } from '../util/fileHelper.js';
import * as util from '../util/util.js';

/**
 * The result of checking one file, or the error that prevented it.
 *
 * An error without a filename is about the whole run, such as a config that can't be loaded. No file is checked then.
 */
export type CheckResult =
    | { readonly filename: string; readonly result: CheckTextInfo; readonly error?: undefined }
    | { readonly filename: string | undefined; readonly result?: undefined; readonly error: Error | ConfigReadError };

/**
 * What is decided once and used for every file.
 */
interface CheckConfig {
    readonly settings: CSpellSettings;
    readonly checkOptions: DocumentValidatorOptions;
    readonly languageId: string | undefined;
    readonly locale: string | undefined;
}

/**
 * Check files one at a time, with the config loaded once.
 *
 * Every error is given back as a result, never thrown.
 */
export async function* checkFiles(
    filenames: readonly string[],
    options: BaseOptions & LegacyOptions,
): AsyncIterable<CheckResult> {
    using configLoader = createRequestConfigLoader(createDefaultRequestContext());
    const config = await loadCheckConfig(configLoader, options).catch(toConfigReadError);
    if (config instanceof ConfigReadError) {
        yield { filename: undefined, error: config };
        return;
    }
    for (const filename of filenames) {
        yield await checkFileWithConfig(filename, config).then(
            (result) => ({ filename, result }),
            (e) => ({ filename, error: toError(e) }),
        );
    }
}

export async function checkFile(filename: string, options: BaseOptions & LegacyOptions): Promise<CheckTextInfo> {
    using configLoader = createRequestConfigLoader(createDefaultRequestContext());
    return await checkFileWithConfig(filename, await loadCheckConfig(configLoader, options));
}

async function loadCheckConfig(
    configLoader: RequestConfigLoader,
    givenOptions: BaseOptions & LegacyOptions,
): Promise<CheckConfig> {
    const options = fixLegacy(givenOptions);
    const { languageId, locale, validateDirectives } = options;
    const configInfo = await configLoader.loadConfigOrThrow(options.config);
    const loadingOptions = configLoader.getConfigLoadingOptions(configInfo);
    const settingsFromCommandLine = util.clean({
        languageId,
        language: locale,
        loadDefaultConfiguration: options.defaultConfiguration,
    });
    const settings = mergeSettings(configInfo.config, settingsFromCommandLine);
    const envRoot = getEnvironmentVariable(environmentKeys.CSPELL_ROOT);
    const root = envRoot ? toFileDirURL(envRoot) : undefined;
    const checkOptions = util.clean({
        configLoader: loadingOptions.configLoader,
        stopConfigSearchAt: loadingOptions.stopConfigSearchAt,
        validateDirectives,
        root,
    });
    return { settings, checkOptions, languageId, locale };
}

async function checkFileWithConfig(filename: string, config: CheckConfig): Promise<CheckTextInfo> {
    const fileInfo = await readFileInfo(filename);
    const doc = fileInfoToDocument(fileInfo, config.languageId, config.locale);
    return checkTextDocument(doc, config.checkOptions, config.settings);
}

function toConfigReadError(e: unknown): ConfigReadError {
    return e instanceof ConfigReadError ? e : new ConfigReadError([toError(e)]);
}
