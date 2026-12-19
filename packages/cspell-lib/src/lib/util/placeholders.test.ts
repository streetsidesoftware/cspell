import { describe, expect, test } from 'vitest';

import {
    envPlaceholder,
    hasEnvPlaceholder,
    hasPlaceholder,
    isOnlyLeadingEnvPlaceholder,
    replaceEnvPlaceholders,
    replacePlaceholders,
} from './placeholders.js';

describe('placeholders', () => {
    test.each`
        text                 | expected
        ${'${cwd}/a.txt'}    | ${true}
        ${'a/${env:HOME}'}   | ${true}
        ${'unterminated ${'} | ${true}
        ${'$cwd/a.txt'}      | ${false}
        ${'{cwd}/a.txt'}     | ${false}
        ${''}                | ${false}
    `('hasPlaceholder $text', ({ text, expected }) => {
        expect(hasPlaceholder(text)).toBe(expected);
    });

    test.each`
        text                     | expected
        ${'${env:HOME}/a.txt'}   | ${true}
        ${'a/${env:HOME}/b.txt'} | ${true}
        ${'unterminated ${env:'} | ${true}
        ${'${cwd}/a.txt'}        | ${false}
        ${'${ENV:HOME}/a.txt'}   | ${false}
        ${'$env:HOME/a.txt'}     | ${false}
    `('hasEnvPlaceholder $text', ({ text, expected }) => {
        expect(hasEnvPlaceholder(text)).toBe(expected);
    });

    test.each`
        text                       | expected
        ${'${env:HOME}/a.txt'}     | ${true}
        ${'${env:HOME}'}           | ${true}
        ${'a/${env:HOME}'}         | ${false}
        ${'${env:A}/${env:B}'}     | ${false}
        ${'${env:A}/${cwd}/a.txt'} | ${false}
        ${'${env:HOME/a.txt'}      | ${false}
        ${'${cwd}/a.txt'}          | ${false}
    `('isOnlyLeadingEnvPlaceholder $text', ({ text, expected }) => {
        expect(isOnlyLeadingEnvPlaceholder(text)).toBe(expected);
    });

    test.each`
        text                                             | values                               | expected
        ${'Hello, ${name}! You are ${age} years old.'}   | ${{ name: 'John', age: '30' }}       | ${'Hello, John! You are 30 years old.'}
        ${'Hello, ${name}! You are ${age} years old.'}   | ${{ name: 'John', age: '' }}         | ${'Hello, John! You are  years old.'}
        ${'Hello, ${name}! You are ${age} years old.'}   | ${{ name: 'John' }}                  | ${'Hello, John! You are ${age} years old.'}
        ${'${env:HOME}/${env:PROJECTS}/cspell/file.txt'} | ${{ 'env:HOME': '/user' }}           | ${'/user/${env:PROJECTS}/cspell/file.txt'}
        ${'no placeholder'}                              | ${{}}                                | ${'no placeholder'}
        ${'unterminated ${name'}                         | ${{ name: 'John' }}                  | ${'unterminated ${name'}
        ${'${outer}'}                                    | ${{ outer: '${inner}', inner: 'x' }} | ${'${inner}'}
    `('replacePlaceholders $text with $values', ({ text, values, expected }) => {
        const lookup = (name: string): string | undefined => values[name];
        expect(replacePlaceholders(text, lookup)).toBe(expected);
    });

    test.each`
        text                                      | values                                  | expected
        ${'${env:HOME}/${env:PROJECTS}/file.txt'} | ${{ HOME: '/user' }}                    | ${'/user/${env:PROJECTS}/file.txt'}
        ${'${env:HOME}/${cwd}/file.txt'}          | ${{ HOME: '/user', cwd: '/work' }}      | ${'/user/${cwd}/file.txt'}
        ${'${cwd}/file.txt'}                      | ${{ cwd: '/work', 'env:cwd': '/work' }} | ${'${cwd}/file.txt'}
        ${'${env:DIR}'}                           | ${{ DIR: '${env:HOME}', HOME: '/u' }}   | ${'${env:HOME}'}
    `('replaceEnvPlaceholders $text with $values', ({ text, values, expected }) => {
        const lookup = (variable: string): string | undefined => values[variable];
        expect(replaceEnvPlaceholders(text, lookup)).toBe(expected);
    });

    test('replaceEnvPlaceholders looks up only the variable names', () => {
        const names: string[] = [];
        replaceEnvPlaceholders('${env:A}/${cwd}/${env:B}', (variable) => {
            names.push(variable);
            return undefined;
        });
        expect(names).toEqual(['A', 'B']);
    });

    test.each`
        variable  | expected
        ${'HOME'} | ${'${env:HOME}'}
        ${''}     | ${'${env:}'}
    `('envPlaceholder $variable', ({ variable, expected }) => {
        expect(envPlaceholder(variable)).toBe(expected);
    });
});
