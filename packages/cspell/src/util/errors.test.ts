import { describe, expect, test } from 'vitest';

import {
    applicationAssert,
    ApplicationError,
    assertOrThrow,
    CheckFailed,
    internalAssert,
    IOError,
    isErrorLike,
    toError,
} from './errors.js';

const oc = (...params: Parameters<typeof expect.objectContaining>) => expect.objectContaining(...params);

describe('errors', () => {
    test.each`
        ErrorClass          | params
        ${CheckFailed}      | ${['no matches']}
        ${ApplicationError} | ${['App Error']}
    `('new $ErrorClass', ({ ErrorClass, params }) => {
        const e = new ErrorClass(...params);
        expect(e instanceof Error).toBe(true);
    });

    test.each`
        error                                | expected
        ${new CheckFailed('')}               | ${true}
        ${new ApplicationError('')}          | ${true}
        ${{ message: 'msg', name: 'error' }} | ${true}
        ${{ name: 'error' }}                 | ${false}
        ${{}}                                | ${false}
        ${null}                              | ${false}
        ${'hello'}                           | ${false}
    `('isError $error', ({ error, expected }) => {
        expect(isErrorLike(error)).toBe(expected);
    });

    test.each`
        error                                                                 | expected
        ${new CheckFailed('CheckFailed')}                                     | ${new CheckFailed('CheckFailed')}
        ${new ApplicationError('App Error')}                                  | ${new ApplicationError('App Error')}
        ${{ message: 'msg', name: 'error' }}                                  | ${oc({ message: 'msg' })}
        ${'hello'}                                                            | ${oc({ message: 'hello' })}
        ${null}                                                               | ${oc({ message: 'null' })}
        ${undefined}                                                          | ${oc({ message: 'undefined' })}
        ${42}                                                                 | ${oc({ message: '42' })}
        ${{}}                                                                 | ${oc({ message: '{}' })}
        ${new IOError('io', { name: 'err', message: 'msg', code: 'ENOENT' })} | ${new IOError('io', { name: 'err', message: 'msg', code: 'ENOENT' })}
    `('toError $error', ({ error, expected }) => {
        expect(toError(error)).toEqual(expected);
    });

    test.each`
        error                                | expected
        ${new CheckFailed('CheckFailed')}    | ${new CheckFailed('CheckFailed')}
        ${new ApplicationError('App Error')} | ${new ApplicationError('App Error')}
        ${{ message: 'msg', name: 'error' }} | ${new Error('msg')}
        ${'hello'}                           | ${new Error('hello')}
        ${{}}                                | ${new Error('{}')}
    `('toError $error', ({ error, expected }) => {
        const e = toError(error);
        expect(e).toEqual(expected);
    });

    test('assertOrThrow throws the given class when the value is falsy', () => {
        expect(() => assertOrThrow('value', CheckFailed, 'message')).not.toThrow();
        expect(() => assertOrThrow('', CheckFailed, 'message')).toThrow(CheckFailed);
        expect(() => assertOrThrow(undefined, CheckFailed, 'message')).toThrow('message');
    });

    test('assertOrThrow creates the error with all the arguments', () => {
        const fn = () => assertOrThrow(false, CheckFailed, 'message', 42);
        expect(fn).toThrow(expect.objectContaining({ message: 'message', exitCode: 42 }));
    });

    test('IOError', () => {
        const cause = toError({ name: 'err', message: 'msg', code: 'ENOENT' });
        const err = new IOError('io', cause);
        expect(err.code).toBe('ENOENT');
        expect(err.isNotFound()).toBe(true);
    });

    test('applicationAssert passes a truthy value', () => {
        expect(() => applicationAssert('folder', 'Must be a folder.')).not.toThrow();
    });

    test.each([undefined, '', 0, false])('applicationAssert throws an ApplicationError for %o', (value) => {
        expect(() => applicationAssert(value, 'Must be a folder.')).toThrow(ApplicationError);
        expect(() => applicationAssert(value, 'Must be a folder.')).toThrow('Must be a folder.');
    });

    test('internalAssert passes a truthy value', () => {
        expect(() => internalAssert('value', 'Must have a value')).not.toThrow();
    });

    test('internalAssert throws an error that is not an ApplicationError, so the CLI prints its stack', () => {
        const fn = () => internalAssert(0, 'Must have a value');
        expect(fn).toThrow('Must have a value');
        expect(fn).not.toThrow(ApplicationError);
    });
});
