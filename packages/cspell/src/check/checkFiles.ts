import type { CSpellSettings } from '@cspell/cspell-types';
import { toFileDirURL } from '@cspell/url';
import type { CheckTextInfo } from 'cspell-lib';
import { checkTextDocument, mergeSettings } from 'cspell-lib';

import { environmentKeys, getEnvironmentVariable } from '../environment.js';
import type { BaseOptions, LegacyOptions } from '../options.js';
import { fixLegacy } from '../options.js';
import type { ConfigInfo } from '../request/index.js';
import { readConfigOrThrow } from '../request/index.js';
import { ConfigReadError, toError } from '../util/errors.js';
import { fileInfoToDocument, readFileInfo } from '../util/fileHelper.js';
import * as util from '../util/util.js';

/**
 * The result of checking one file, or the error that prevented it.
 *
 * An error without a filename means that the config can't be loaded. No file is checked then.
 */
export type CheckResult =
    | { readonly filename: string; readonly result: CheckTextInfo; readonly error?: undefined }
    | { readonly filename: string | undefined; readonly result?: undefined; readonly error: Error | ConfigReadError };

interface CheckConfig {
    readonly options: BaseOptions;
    readonly settings: CSpellSettings;
    readonly stopConfigSearchAt: ConfigInfo['stopConfigSearchAt'];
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
    const config = await loadCheckConfig(options).catch(toConfigReadError);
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
    return checkFileWithConfig(filename, await loadCheckConfig(options));
}

async function loadCheckConfig(givenOptions: BaseOptions & LegacyOptions): Promise<CheckConfig> {
    const options = fixLegacy(givenOptions);
    const configInfo = await readConfigOrThrow(options.config);
    const settingsFromCommandLine = util.clean({
        languageId: options.languageId,
        language: options.locale,
        loadDefaultConfiguration: options.defaultConfiguration,
    });
    const settings = mergeSettings(configInfo.config, settingsFromCommandLine);
    return { options, settings, stopConfigSearchAt: configInfo.stopConfigSearchAt };
}

async function checkFileWithConfig(filename: string, config: CheckConfig): Promise<CheckTextInfo> {
    const { settings, stopConfigSearchAt } = config;
    const { locale, languageId, validateDirectives } = config.options;
    const fileInfo = await readFileInfo(filename);
    const doc = fileInfoToDocument(fileInfo, languageId, locale);
    const envRoot = getEnvironmentVariable(environmentKeys.CSPELL_ROOT);
    const root = envRoot ? toFileDirURL(envRoot) : undefined;
    return checkTextDocument(doc, util.clean({ validateDirectives, stopConfigSearchAt, root }), settings);
}

function toConfigReadError(e: unknown): ConfigReadError {
    return e instanceof ConfigReadError ? e : new ConfigReadError([toError(e)]);
}
