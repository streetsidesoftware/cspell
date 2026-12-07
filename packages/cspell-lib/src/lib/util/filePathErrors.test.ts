import { describe, expect, test } from 'vitest';

import { EnvNoAccessError, EnvNotSetError, FileNotFoundError } from './filePathErrors.js';

describe('filePathErrors', () => {
    test.each`
        error                                             | message
        ${new EnvNotSetError(['A'], '/f', 'f')}           | ${'environment variable "A" is not set'}
        ${new EnvNotSetError(['A', 'B'], '/f', 'f')}      | ${'environment variables "A" and "B" are not set'}
        ${new EnvNotSetError(['A', 'B', 'C'], '/f', 'f')} | ${'environment variables "A", "B", and "C" are not set'}
        ${new EnvNoAccessError(['A'], '/f', 'f')}         | ${'no access to environment variable "A"'}
        ${new EnvNoAccessError(['A', 'B'], '/f', 'f')}    | ${'no access to environment variables "A" and "B"'}
        ${new FileNotFoundError('/f', 'f')}               | ${'not found'}
    `('$error.name $message', ({ error, message }) => {
        expect(error.message).toBe(message);
    });

    test('JSON keeps the name, the message, and the fields', () => {
        const error = new EnvNotSetError(['WORDS_DIR'], '/p/${env:WORDS_DIR}/words.txt', '${env:WORDS_DIR}/words.txt');
        expect(JSON.parse(JSON.stringify({ errors: [error] }))).toEqual({
            errors: [
                {
                    name: 'EnvNotSetError',
                    message: 'environment variable "WORDS_DIR" is not set',
                    filename: '/p/${env:WORDS_DIR}/words.txt',
                    rawFilename: '${env:WORDS_DIR}/words.txt',
                    variables: ['WORDS_DIR'],
                },
            ],
        });
    });
});
