import type { ICSpellConfigFile } from './CSpellConfigFile.js';
import { ParseError, SerializeError } from './CSpellConfigFile/index.js';
import type { DeserializerNext, DeserializerParams, SerializerNext } from './Serializer.js';

export const defaultNextDeserializer: DeserializerNext = (content: DeserializerParams) => {
    throw new ParseError(content.url, 'Unable to parse config file:');
};

export const defaultNextSerializer: SerializerNext = (file: ICSpellConfigFile) => {
    throw new SerializeError(file.url);
};
