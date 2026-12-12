import { cleanUrl } from '@cspell/url';

import type { ICSpellConfigFile } from './CSpellConfigFile.js';
import type { DeserializerNext, DeserializerParams, SerializerNext } from './Serializer.js';

export const defaultNextDeserializer: DeserializerNext = (content: DeserializerParams) => {
    throw new Error(`Unable to parse config file: "${cleanUrl(content.url)}"`);
};

export const defaultNextSerializer: SerializerNext = (file: ICSpellConfigFile) => {
    throw new Error(`Unable to serialize config file: "${cleanUrl(file.url)}"`);
};
