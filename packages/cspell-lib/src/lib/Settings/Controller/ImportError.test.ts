import { describe, expect, test } from 'vitest';

import { ConfigFileReadError, ImportError, UnsupportedPnpFile, UnsupportedSchema } from './ImportError.js';

describe('ImportError', () => {
    test.each`
        error
        ${new UnsupportedSchema('message')}
        ${new UnsupportedPnpFile('message')}
        ${new ImportError('message')}
    `('UnsupportedSchema', ({ error }) => {
        expect(error).toBeInstanceOf(Error);
    });
});

describe('ConfigFileReadError', () => {
    test.each`
        filename                                                     | expected
        ${'cspell.json'}                                             | ${'Failed to read config file: "cspell.json"\n  cause'}
        ${'https://user:token@example.com/cspell.json?key=abc#part'} | ${'Failed to read config file: "https://example.com/cspell.json"\n  cause'}
    `('ConfigFileReadError $filename', ({ filename, expected }) => {
        const error = new ConfigFileReadError(filename, new Error('cause'));
        expect(error).toBeInstanceOf(ImportError);
        expect(error.message).toBe(expected);
    });
});
