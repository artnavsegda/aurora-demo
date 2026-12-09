import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, test } from 'node:test'

import { applyFixtureOverlays, parseFixturePaths } from '../src/fixture-overlay.mjs'

function tmp() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'aurora-fixtures-'))
}

function write(dir, name, value) {
    const file = path.join(dir, name)
    fs.writeFileSync(file, JSON.stringify(value))
    return file
}

function base() {
    return {
        source: 'base',
        hostname: 'Router',
        model: 'Base',
        serial: 'BASE-1',
        list: ['/ip/interface', '/mobile/modem'],
        hidden: ['/defaults'],
        data: {
            '/ip/interface': { get: { bridge0: { name: 'bridge0' } }, status: null, records: {} },
            '/mobile/modem': { get: {}, status: null, records: {} },
        },
    }
}

describe('fixture overlays', () => {
    test('один объект добавляет пути и dashboard', () => {
        const dir = tmp()
        const file = write(dir, 'extra.json', {
            model: 'Overlay',
            list: ['/custom', '/ip/interface'],
            data: { '/custom': { get: { x: 1 }, status: null, records: {} } },
            dashboard: [{ label: 'device', items: [] }],
        })
        const result = applyFixtureOverlays(base(), [], [file])

        assert.equal(result.fixture.model, 'Overlay')
        assert.deepEqual(result.fixture.list, ['/ip/interface', '/mobile/modem', '/custom'])
        assert.deepEqual(result.fixture.data['/custom'].get, { x: 1 })
        assert.deepEqual(result.dashboard, [{ label: 'device', items: [] }])
    })

    test('несколько файлов: данные перезаписываются, list объединяется', () => {
        const dir = tmp()
        const one = write(dir, 'one.json', {
            data: { '/custom': { get: { x: 1 }, status: null, records: {} } },
            list: ['/custom'],
        })
        const two = write(dir, 'two.json', {
            data: { '/custom': { get: { x: 2 }, status: null, records: {} } },
            list: ['/custom', '/other'],
        })
        const result = applyFixtureOverlays(base(), [], [one, two])

        assert.equal(result.fixture.data['/custom'].get.x, 2)
        assert.deepEqual(result.fixture.list, ['/ip/interface', '/mobile/modem', '/custom', '/other'])
    })

    test('массив — это dashboard, обёртка fixtures поддержана', () => {
        const dir = tmp()
        const dashboard = write(dir, 'dashboard.json', [{ label: 'mobile', items: [] }])
        const wrapped = write(dir, 'wrapped.json', {
            fixtures: { serial: 'NEW-1', data: { '/x': { get: {}, status: null, records: {} } } },
        })
        const result = applyFixtureOverlays(base(), [], [wrapped, dashboard])

        assert.equal(result.fixture.serial, 'NEW-1')
        assert.deepEqual(result.fixture.data['/x'].get, {})
        assert.deepEqual(result.dashboard, [{ label: 'mobile', items: [] }])
    })

    test('пути и ошибки', () => {
        assert.deepEqual(parseFixturePaths(' a.json, b.json ,, '), ['a.json', 'b.json'])
        assert.deepEqual(parseFixturePaths(''), [])
        assert.throws(() => applyFixtureOverlays(base(), [], ['/no/such.json']), /not found/)
    })
})
