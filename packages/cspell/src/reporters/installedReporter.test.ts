import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, describe, expect, test, vi } from 'vitest';

import { pathFixtures } from '../test/test.helper.js';
import { findInstalledReporter } from './installedReporter.js';

const fixture = path.join(pathFixtures, 'features/trust-level');
const silentReporter = path.join(fixture, 'silent-reporter.mjs');

afterEach(() => {
    vi.restoreAllMocks();
});

describe('findInstalledReporter', () => {
    test('default', () => {
        expect(findInstalledReporter('default')).toBe('default');
    });

    test('a package installed with cspell', () => {
        expect(findInstalledReporter('@cspell/cspell-json-reporter')).toMatch(
            /^file:.*\/cspell-json-reporter\/.*\.js$/,
        );
    });

    test.each([
        silentReporter,
        pathToFileURL(silentReporter).href,
        './silent-reporter.mjs',
        '../trust-level/silent-reporter.mjs',
        'fixture-reporter',
        '@cspell/cspell-json-reporter/dist/index.js',
        '@cspell/..',
        '@cspell/unknown-reporter',
        'node:fs',
        'fs',
        'data:text/javascript,export function getReporter() { return {}; }',
        '',
    ])('%s is not found', (reporter) => {
        vi.spyOn(process, 'cwd').mockReturnValue(fixture);
        expect(findInstalledReporter(reporter)).toBeUndefined();
    });
});
