import type { CSpellUserSettings } from '@cspell/cspell-types';
import { findMatchingFileTypes } from '@cspell/filetypes';

import type { TextDocument, TextDocumentRef } from '../Models/TextDocument.js';
import type { CSpellSettingsInternal } from '../Settings/index.js';
import { calcOverrideSettings, configLoaderOrDefault, mergeSettings } from '../Settings/index.js';
import { combineTextAndLanguageSettings } from '../Settings/TextDocumentSettings.js';
import { uriToFilePath } from '../util/Uri.js';
import type { DocumentSettingsOptions } from './ValidateTextOptions.js';

/**
 * Combines all relevant setting values into a final configuration to be used for spell checking.
 * It applies any overrides and appropriate language settings by taking into account the document type (languageId)
 * the locale (natural language) and any in document settings.
 *
 * Note: this method will not search for configuration files. Configuration files should already be merged into `settings`.
 * It is NOT necessary to include the cspell defaultSettings or globalSettings. They will be applied within this function.
 * @param document - The document to be spell checked. Note: if the URI doesn't have a path, overrides cannot be applied.
 *   `locale` - if defined will be used unless it is overridden by an in-document setting.
 *   `languageId` - if defined will be used to select appropriate file type dictionaries.
 * @param settings - The near final settings. Should already be the combination of all configuration files.
 * @param options - The root folder used by the `overrides` globs, and the loader for the default and global settings.
 */

export async function determineTextDocumentSettings(
    doc: TextDocument | TextDocumentRef,
    settings: CSpellUserSettings,
    options?: DocumentSettingsOptions,
): Promise<CSpellSettingsInternal> {
    const filename = uriToFilePath(doc.uri);
    const configLoader = configLoaderOrDefault(options?.configLoader);
    const settingsWithDefaults = mergeSettings(
        await configLoader.getDefaultSettings(settings.loadDefaultConfiguration ?? true),
        await configLoader.getGlobalSettingsAsync(),
        settings,
    );
    const fileSettings = calcOverrideSettings(settingsWithDefaults, filename, options);
    const languageIds = fileSettings?.languageId?.length
        ? fileSettings.languageId
        : doc.languageId
          ? doc.languageId
          : findMatchingFileTypes(filename);
    if (doc.locale) {
        fileSettings.language = doc.locale;
    }
    return combineTextAndLanguageSettings(fileSettings, doc.text, languageIds);
}
