import { describe, expect, test } from 'vitest';

import * as DefaultSettings from './DefaultSettings.js';

describe('Validate Default Settings', () => {
    test('the static default settings', () => {
        const df = DefaultSettings._defaultSettings;
        expect(df.name).toBe('Static Defaults');
    });
});
