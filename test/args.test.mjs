import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { parseServerArgs } from '../src/args.mjs'

describe('server args', () => {
    test('--fixtures принимает один файл и список', () => {
        assert.deepEqual(parseServerArgs(['--fixtures', 'one.json']).fixtures, ['one.json'])
        assert.deepEqual(parseServerArgs(['--fixtures', 'one.json,two.json']).fixtures, ['one.json', 'two.json'])
        assert.deepEqual(parseServerArgs(['--fixtures=one.json,two.json']).fixtures, ['one.json', 'two.json'])
    })

    test('-f можно повторять', () => {
        assert.deepEqual(parseServerArgs(['-f', 'one.json', '-f', 'two.json']).fixtures, ['one.json', 'two.json'])
    })

    test('help и неизвестный аргумент', () => {
        assert.equal(parseServerArgs(['--help']).help, true)
        assert.throws(() => parseServerArgs(['--nope']), /unknown argument/)
        assert.throws(() => parseServerArgs(['--fixtures']), /requires a path/)
    })
})
