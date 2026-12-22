import { readFileSync } from 'node:fs';
import * as path from 'node:path';

import { describe, expect, test } from 'vitest';

interface SchemaDefinition {
    enum?: string[];
    properties?: Record<string, { $ref?: string; description?: string }>;
}

const schema: { definitions: Record<string, SchemaDefinition> } = JSON.parse(
    readFileSync(path.join(__dirname, '../cspell.schema.json'), 'utf8'),
);

const fileTypes = schema.definitions.DictionaryFileTypes.enum ?? [];

const describedTypeProperties = Object.entries(schema.definitions)
    .map(([name, def]) => [name, def.properties?.type] as const)
    .filter(([, prop]) => prop?.$ref === '#/definitions/DictionaryFileTypes' && prop.description)
    .map(([name, prop]) => [name, prop?.description ?? ''] as const);

describe('DictionaryDefinition', () => {
    test('the schema has dictionary file types and described `type` properties', () => {
        expect(fileTypes).toContain('T');
        expect(describedTypeProperties.length).toBeGreaterThan(0);
    });

    test.each(describedTypeProperties)('the `type` description of %s lists every file type', (_name, description) => {
        for (const t of fileTypes) {
            expect(description).toContain(`- ${t} - `);
        }
    });
});
