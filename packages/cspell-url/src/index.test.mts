import { describe, expect, test } from 'vitest';

import * as urlIndex from './index.mts';

describe('index', () => {
    test('exports', () => {
        expect(urlIndex).toMatchObject({
            urlBasename: expect.any(Function),
            encodePathChars: expect.any(Function),
            FileUrlBuilder: expect.any(Function),
            isFileURL: expect.any(Function),
            normalizeFilePathForUrl: expect.any(Function),
            toFileURL: expect.any(Function),
            basenameOfUrlPathname: expect.any(Function),
            cleanUrl: expect.any(Function),
            isURL: expect.any(Function),
            isUrlLike: expect.any(Function),
            toURL: expect.any(Function),
            urlParent: expect.any(Function),
            urlRemoveFilename: expect.any(Function),
        });
    });
});
