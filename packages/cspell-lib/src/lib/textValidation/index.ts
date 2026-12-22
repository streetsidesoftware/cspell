export type { ValidationIssue } from '../Models/ValidationIssue.js';
export type { ValidationResult } from '../Models/ValidationResult.js';
export type { Offset, SimpleRange } from '../Transform/index.js';
export type { CheckTextInfo, TextInfoItem } from './checkText.js';
export { checkText, checkTextDocument, IncludeExcludeFlag } from './checkText.js';
export type { DocumentValidatorOptions } from './docValidator.js';
export { DocumentValidator, shouldCheckDocument } from './docValidator.js';
export { calcTextInclusionRanges } from './textValidator.js';
export type {
    ValidateDocumentOptions,
    ValidateDocumentOptionsBase,
    ValidateTextOptions,
} from './ValidateTextOptions.js';
export type { CheckOptions, IncludeExcludeOptions, ValidationOptions } from './ValidationTypes.js';
export { validateText } from './validator.js';
