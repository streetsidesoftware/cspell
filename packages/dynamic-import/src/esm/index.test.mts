import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { describe, expect, test } from 'vitest';

import type * as helloWorld from '../../fixtures/hello_world.mjs';
import { dynamicImport, isPackageName } from './index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const __root = path.join(__dirname, '../..');
const __fixtures = path.join(__root, 'fixtures');

const __fixtures_relative = path.relative(__dirname, __fixtures);

function oc(obj: unknown) {
    return expect.objectContaining(obj);
}

describe('index', () => {
    test.each`
        moduleName                                                      | parents
        ${path.join(__fixtures_relative, 'hello_world.mjs')}            | ${undefined}
        ${'./hello_world.mjs'}                                          | ${[__fixtures]}
        ${'./hello_world.mjs'}                                          | ${__fixtures}
        ${'./hello_world.mjs'}                                          | ${pathToFileURL(__fixtures + '/')}
        ${'./hello_world.mjs'}                                          | ${[__dirname, __fixtures]}
        ${path.join(__root, 'fixtures/hello_world.mjs')}                | ${undefined}
        ${pathToFileURL(path.join(__root, 'fixtures/hello_world.mjs'))} | ${undefined}
    `('dynamicImportFrom $moduleName $parents', async ({ moduleName, parents }) => {
        const pModule = dynamicImport<typeof helloWorld>(moduleName, parents);
        const m = await pModule;
        expect(m.sayHello).toBeTypeOf('function');
    });

    test.each`
        moduleName             | parents        | expected
        ${'./hello_world.mjs'} | ${undefined}   | ${oc({ message: expect.stringMatching(/^Cannot find module/), code: 'ERR_MODULE_NOT_FOUND' })}
        ${'./hello_world.mjs'} | ${[__dirname]} | ${oc({ message: expect.stringMatching(/^Cannot find module/), code: 'ERR_MODULE_NOT_FOUND' })}
    `('dynamicImportFrom NOT FOUND $moduleName $parents', async ({ moduleName, parents, expected }) => {
        const pModule = dynamicImport<typeof helloWorld>(moduleName, parents);
        await expect(pModule).rejects.toBeInstanceOf(Error);
        await expect(pModule).rejects.toEqual(expected);
    });
});

describe('isPackageName', () => {
    test.each(['my-package', 'my.package', 'my_package', '@scope/my-package'])('%s is a package name', (name) => {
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
    ])('%s is not a package name', (name) => {
        expect(isPackageName(name)).toBe(false);
    });
});
