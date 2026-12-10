import { describe, expect, test } from 'vitest';

import { replaceTemplate } from './templates.js';

describe('replaceTemplate', () => {
    test.each`
        template                                         | values                               | expected
        ${'Hello, ${name}! You are ${age} years old.'}   | ${{ name: 'John', age: '30' }}       | ${'Hello, John! You are 30 years old.'}
        ${'Hello, ${name}! You are ${age} years old.'}   | ${{ name: 'John', age: '' }}         | ${'Hello, John! You are  years old.'}
        ${'Hello, ${name}! You are ${age} years old.'}   | ${{ name: 'John' }}                  | ${'Hello, John! You are ${age} years old.'}
        ${'${env:HOME}/${env:PROJECTS}/cspell/file.txt'} | ${{ 'env:HOME': '/user' }}           | ${'/user/${env:PROJECTS}/cspell/file.txt'}
        ${'no template'}                                 | ${{}}                                | ${'no template'}
        ${'unterminated ${name'}                         | ${{ name: 'John' }}                  | ${'unterminated ${name'}
        ${'${outer}'}                                    | ${{ outer: '${inner}', inner: 'x' }} | ${'${inner}'}
    `('replaceTemplate $template with $values', ({ template, values, expected }) => {
        const lookup = (name: string): string | undefined => values[name];
        expect(replaceTemplate(template, lookup)).toBe(expected);
    });
});
