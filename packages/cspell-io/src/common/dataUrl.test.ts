import { afterEach, describe, expect, test, vi } from 'vitest';

import { decodeDataUrl, encodeDataUrl, guessMimeType, removeDataFromUrl, toDataUrl } from './dataUrl.js';

describe('dataUrl', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    test.each`
        data                            | mediaType                   | attributes                     | expected
        ${'Hello, World!'}              | ${'text/plain'}             | ${undefined}                   | ${'data:text/plain;charset=utf-8,Hello%2C%20World!'}
        ${'Hello, World!'}              | ${'text/plain'}             | ${[['filename', 'hello.txt']]} | ${'data:text/plain;charset=utf-8;filename=hello.txt,Hello%2C%20World!'}
        ${'Hello, World! %%%%$$$$,,,,'} | ${'text/plain'}             | ${undefined}                   | ${'data:text/plain;charset=utf-8;base64,SGVsbG8sIFdvcmxkISAlJSUlJCQkJCwsLCw='}
        ${Buffer.from('Hello, World!')} | ${'text/plain'}             | ${[['filename', 'hello.txt']]} | ${'data:text/plain;filename=hello.txt;base64,SGVsbG8sIFdvcmxkIQ==' /* cspell:disable-line */}
        ${'☸☹☺☻☼☾☿'}                    | ${'text/plain'}             | ${undefined}                   | ${'data:text/plain;charset=utf-8;base64,4pi44pi54pi64pi74pi84pi+4pi/'}
        ${'Hello, World!'}              | ${'application/vnd.cspell'} | ${undefined}                   | ${'data:application/vnd.cspell;charset=utf-8,Hello%2C%20World!'}
    `('encodeDataUrl $data', ({ data, mediaType, attributes, expected }) => {
        const url = encodeDataUrl(data, mediaType, attributes);
        expect(url).toEqual(expected);
        const urlObj = toDataUrl(data, mediaType, attributes);
        expect(urlObj.toString()).toEqual(url);
    });

    test.each`
        url                                                                          | expected
        ${'data:text/plain;charset=utf8,Hello%2C%20World!'}                          | ${{ mediaType: 'text/plain', encoding: 'utf8', data: Buffer.from('Hello, World!'), attributes: new Map([['charset', 'utf8']]) }}
        ${'data:text/plain;charset=utf8;filename=hello.txt,Hello%2C%20World!'}       | ${{ mediaType: 'text/plain', encoding: 'utf8', data: Buffer.from('Hello, World!'), attributes: new Map([['charset', 'utf8'], ['filename', 'hello.txt']]) }}
        ${'data:text/plain;charset=utf8;base64,SGVsbG8sIFdvcmxkISAlJSUlJCQkJCwsLCw'} | ${{ mediaType: 'text/plain', encoding: 'utf8', data: Buffer.from('Hello, World! %%%%$$$$,,,,'), attributes: new Map([['charset', 'utf8']]) }}
        ${'data:text/plain;base64,SGVsbG8sIFdvcmxkIQ' /* cspell:disable-line */}     | ${{ mediaType: 'text/plain', data: Buffer.from('Hello, World!'), attributes: new Map() }}
        ${'data:text/plain;charset=utf8;base64,4pi44pi54pi64pi74pi84pi-4pi_'}        | ${{ mediaType: 'text/plain', encoding: 'utf8', data: Buffer.from('☸☹☺☻☼☾☿'), attributes: new Map([['charset', 'utf8']]) }}
    `('encodeDataUrl $url', ({ url, expected }) => {
        const data = decodeDataUrl(url);
        expect({ ...data, data: Buffer.from(data.data) }).toEqual(expected);
    });

    test.each`
        url                                                    | expected
        ${'data:,hello'}                                       | ${'data:'}
        ${'data:;base64,aGk='}                                 | ${'data:'}
        ${'data:text/plain,a,b;base64,c'}                      | ${'data:text/plain'}
        ${'data:text/javascript;filename=a.js,export {}'}      | ${'data:text/javascript;filename=a.js'}
        ${'data:application/wasm;filename=a.wasm;base64,AGFz'} | ${'data:application/wasm;filename=a.wasm'}
        ${'data:text/plain;charset=utf8;filename=a%2Cb.txt,1'} | ${'data:text/plain;charset=utf8;filename=a%2Cb.txt'}
        ${'data:text/plain;filename=a.txt'}                    | ${'data:text/plain;filename=a.txt'}
    `('removeDataFromUrl $url', ({ url, expected }) => {
        expect(removeDataFromUrl(new URL(url)).href).toBe(expected);
    });

    test.each`
        name            | bytes
        ${'no data'}    | ${[]}
        ${'one byte'}   | ${[0]}
        ${'two bytes'}  | ${[255, 254]}
        ${'every byte'} | ${Array.from({ length: 256 }, (_, i) => i)}
    `('bytes without a global Buffer: $name', ({ bytes }) => {
        const data = new Uint8Array([1, ...bytes, 2]).subarray(1, -1);
        const url = encodeDataUrl(data, 'application/wasm');
        vi.stubGlobal('Buffer', undefined);
        expect(encodeDataUrl(data, 'application/wasm')).toBe(url);
        expect([...decodeDataUrl(url).data]).toEqual(bytes);
    });

    test('a URL with bytes can be fetched', async () => {
        const bytes = [255, 254, 104, 0];
        const response = await fetch(toDataUrl(new Uint8Array(bytes), 'application/wasm'));
        expect([...new Uint8Array(await response.arrayBuffer())]).toEqual(bytes);
        expect(response.headers.get('content-type')).toBe('application/wasm');
    });

    test.each`
        url                          | expected
        ${'data:;base64,__5oAA'}     | ${[255, 254, 104, 0]}
        ${'data:;base64,aGk%3D'}     | ${[104, 105]}
        ${'data:;base64,%2B%2F%2BA'} | ${[251, 255, 128]}
    `('decodeDataUrl base64 $url', ({ url, expected }) => {
        expect([...decodeDataUrl(url).data]).toEqual(expected);
        vi.stubGlobal('Buffer', undefined);
        expect([...decodeDataUrl(url).data]).toEqual(expected);
    });

    test.each`
        url
        ${'data:,caf%C3%A9'}
        ${'data:text/plain;base64,Y2Fmw6k='}
        ${'data:text/plain;base64,Y2Fmw6k'}
    `('decodeDataUrl without a global Buffer: $url', ({ url }) => {
        vi.stubGlobal('Buffer', undefined);
        expect(new TextDecoder().decode(decodeDataUrl(url).data)).toBe('café');
    });

    test.each`
        file                 | expected
        ${'cities.txt'}      | ${'text/plain'}
        ${'cities.txt.gz'}   | ${'application/gzip'}
        ${'cities.trie'}     | ${'application/vnd.cspell.dictionary+trie'}
        ${'cities.trie.gz'}  | ${'application/vnd.cspell.dictionary+trie.gz'}
        ${'package.json'}    | ${'application/json'}
        ${'workflow.yml'}    | ${'application/x-yaml'}
        ${'workflow.yaml'}   | ${'application/x-yaml'}
        ${'cities.btrie'}    | ${'application/vnd.cspell.dictionary+btrie'}
        ${'cities.btrie.gz'} | ${'application/vnd.cspell.dictionary+btrie.gz'}
        ${'plugin.js'}       | ${'text/javascript'}
        ${'plugin.mjs'}      | ${'text/javascript'}
        ${'plugin.cjs'}      | ${'text/javascript'}
        ${'plugin.ts'}       | ${'application/typescript'}
        ${'plugin.mts'}      | ${'application/typescript'}
        ${'plugin.cts'}      | ${'application/typescript'}
        ${'plugin.js.gz'}    | ${'application/gzip'}
        ${'parser.wasm'}     | ${'application/wasm'}
        ${'unknown'}         | ${undefined}
    `('guessMimeType $file', ({ file, expected }) => {
        expect(guessMimeType(file)).toEqual(expected);
    });
});
