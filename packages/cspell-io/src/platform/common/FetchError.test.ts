import { inspect } from 'node:util';

import { describe, expect, test } from 'vitest';

import { toURL } from '../../lib/url/index.js';
import { FetchUrlError, toError, toFetchUrlError } from './FetchError.js';

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

describe('FetchError', () => {
    test.each`
        url                    | status | message       | expected
        ${'http://google.com'} | ${404} | ${undefined}  | ${oc({ code: 'ENOENT', message: 'URL not found.' })}
        ${'http://google.com'} | ${403} | ${undefined}  | ${oc({ code: 'EACCES', message: 'Permission denied.' })}
        ${'http://google.com'} | ${403} | ${'Not good'} | ${oc({ code: 'EACCES', message: 'Not good' })}
        ${'http://google.com'} | ${500} | ${''}         | ${oc({ code: 'ECONNREFUSED', message: 'Fatal Error' })}
    `('create $status $message', ({ url, status, message, expected }) => {
        url = toURL(url);
        const e = FetchUrlError.create(url, status, message);
        expect(e).toEqual(expected);
        expect(e.url).toBe(url);
    });

    test.each`
        url                    | error                                                                                                      | expected
        ${'http://google.com'} | ${new Error('Not good')}                                                                                   | ${oc({ code: undefined, message: 'Not good' })}
        ${'http://google.com'} | ${Object.assign(new Error('Type Error'), { code: 'ENOENT', message: 'Not found' })}                        | ${oc({ code: 'ENOENT', message: 'Not found' })}
        ${'http://google.com'} | ${Object.assign(new Error('Not found'), { cause: { code: 'ENOTFOUND', message: 'Get Address failed.' } })} | ${oc({ code: 'ENOTFOUND', message: 'Get Address failed.' })}
    `('fromError $error', ({ url, error, expected }) => {
        url = toURL(url);
        const e = FetchUrlError.fromError(url, error);
        expect(e).toEqual(expected);
        expect(e.url).toBe(url);
    });

    test('fromError names the URL without its user name, password, query or fragment', () => {
        const url = new URL('https://user:token@example.com/words.txt?key=abc#part');
        const error = new TypeError(`Request cannot be constructed from a URL that includes credentials: ${url.href}`);
        const e = FetchUrlError.fromError(url, error);
        expect(e.message).toBe(
            'Request cannot be constructed from a URL that includes credentials: https://example.com/words.txt',
        );
    });

    test('the url is kept but left out of a display of the error', () => {
        const url = new URL('https://user:token@example.com/words.txt?key=abc#part');
        const e = FetchUrlError.create(url, 404);
        expect(e.url).toBe(url);
        expect(Object.keys(e)).not.toContain('url');
        expect(inspect(e)).not.toContain('token');
        expect(JSON.stringify(e)).not.toContain('token');
    });

    test('Validate Node util.inspect assumptions: a property that is not enumerable is left out', () => {
        const obj = {};
        Object.defineProperty(obj, 'hidden', { value: 'secret' });
        expect(inspect(obj)).not.toContain('secret');
        expect(inspect(new Error('message', { cause: obj }))).not.toContain('secret');
    });

    test('Validate Node fetch assumptions: a URL with credentials is in the message', async () => {
        // FetchUrlError relies on the message holding `url.href` exactly.
        const url = new URL('https://user:token@example.invalid/words.txt');
        await expect(fetch(url)).rejects.toThrow(url.href);
    });

    test.each`
        err                      | expected
        ${new Error('Not good')} | ${new Error('Not good')}
        ${'hello'}               | ${new Error('Unknown Error')}
    `('toError', ({ err, expected }) => {
        expect(toError(err)).toEqual(expected);
    });

    test.each`
        err                      | expected
        ${new Error('Not good')} | ${new FetchUrlError('Not good', undefined, undefined, new URL('https://example.com/'))}
    `('toFetchUrlError', ({ err, expected }) => {
        const url = new URL('https://example.com/');
        expect(toFetchUrlError(err, url)).toEqual(expected);
    });
});
