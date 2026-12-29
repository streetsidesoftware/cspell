import { describe, expect, test } from 'vitest';

import { isPackageName } from './dynamicImport.mjs';

describe('isPackageName', () => {
    test.each(['my-package', 'my.package', 'my_package', '@scope/my-package'])('%s can be a package name', (name) => {
        expect(isPackageName(name)).toBe(true);
    });

    test.each([
        '',
        '.',
        '..',
        './my-package',
        '../my-package',
        '/my-package',
        'C:\\my-package',
        'file:///my-package/index.js',
        'node:fs',
        'my-package/index.js',
        '@scope',
        '@scope/',
        '@scope/..',
        '@scope/my-package/index.js',
    ])('%s can not be a package name', (name) => {
        expect(isPackageName(name)).toBe(false);
    });
});
