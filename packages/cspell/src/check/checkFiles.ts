import type { CSpellSettings } from '@cspell/cspell-types';
import type { CheckTextInfo, DocumentValidatorOptions } from 'cspell-lib';
import { checkTextDocument } from 'cspell-lib';

import { fileInfoToDocument, readFileInfo } from '../files/index.js';
import type { BaseOptions, LegacyOptions } from '../options.js';
import { fixLegacy } from '../options.js';
import type { InitialConfig } from '../request/index.js';
import { determineInitialConfig } from '../request/index.js';
import { ApplicationError, assertOrThrow, ConfigReadError, toError } from '../util/errors.js';
import * as util from '../util/util.js';

/**
 * The result of checking one file, or the error that prevented it.
 *
 * An error without a filename is about the whole run, such as a `--config` file that can't be loaded. No file is checked then.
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
    try {
        const useOptions = fixLegacy(options);
        using initial = await determineInitialConfig(useOptions);
        const config = createCheckConfig(initial, useOptions);
        for (const filename of filenames) {
            yield await checkFileWithConfig(filename, config).then(
                (result) => ({ filename, result }),
                (e) => ({ filename, error: toError(e) }),
            );
        }
    } catch (e) {
        yield { filename: undefined, error: toRunError(e) };
    }
}

export async function checkFile(filename: string, options: BaseOptions & LegacyOptions): Promise<CheckTextInfo> {
    const useOptions = fixLegacy(options);
    using initial = await determineInitialConfig(useOptions);
    return await checkFileWithConfig(filename, createCheckConfig(initial, useOptions));
}

function createCheckConfig(initial: InitialConfig, options: BaseOptions): CheckConfig {
    const { languageId, locale, validateDirectives } = options;
    const loadingOptions = initial.configLoader.getConfigLoadingOptions(initial);
    const checkOptions = util.clean({
        configLoader: loadingOptions.configLoader,
        stopConfigSearchAt: loadingOptions.stopConfigSearchAt,
        validateDirectives,
        root: loadingOptions.root,
    });
    return { settings: initial.config, checkOptions, languageId, locale };
}

async function checkFileWithConfig(filename: string, config: CheckConfig): Promise<CheckTextInfo> {
    const fileInfo = await readFileInfo(filename);
    const doc = fileInfoToDocument(fileInfo, config.languageId, config.locale);
    const result = await checkTextDocument(doc, config.checkOptions, config.settings);
    const { errors = [] } = result;
    assertOrThrow(!errors.length, ConfigReadError, errors);
    return result;
}

function toRunError(e: unknown): ApplicationError {
    return e instanceof ApplicationError ? e : new ConfigReadError([toError(e)]);
}
