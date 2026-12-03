import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { analyzeSchemas, effectiveSchema, loadDocs } from '../scripts/check-schemas.mjs'

const docs = loadDocs()

function section(path) {
    return docs.get(path)?.patternProperties?.['.*']
}

describe('подтверждённые правки схем [#75557467]', () => {
    test('fdb: MAC ссылается на существующий macaddr', () => {
        const mac = section('/network/fdb').properties.mac
        assert.equal(mac.$ref, '/defaults#/definitions/macaddr')
        assert.equal(typeof effectiveSchema(mac, '/network/fdb', docs).pattern, 'string')
    })

    test('mangle: у set-* нет булева required', () => {
        const props = section('/firewall/mangle').properties
        for (const name of ['set-mark', 'set-dscp', 'set-mss', 'set-ttl'])
            assert.notEqual(props[name].required, true, name)
    })

    test('sms: message — строка, а не type: text', () => {
        const message = docs.get('/mobile/sms')
            .actions['send-sms'].schema.properties.message
        assert.equal(message.type, 'string')
    })

    test('l2tp-v3: строковые UDP-порты без minimum', () => {
        const props = section('/tunnel/l2tp-v3').properties
        for (const name of ['udp-dport', 'udp-sport']) {
            assert.equal(props[name].minimum, undefined, name)
            assert.equal(effectiveSchema(props[name], '/tunnel/l2tp-v3', docs).type, 'string')
        }
    })

    test('check-schemas больше не считает эти пути ошибочными', () => {
        const { issues } = analyzeSchemas()
        const errors = issues.filter((i) => i.level === 'error')
        for (const path of ['/network/fdb', '/firewall/mangle', '/mobile/sms', '/tunnel/l2tp-v3'])
            assert.equal(errors.some((i) => i.docPath === path), false, path)
    })
})
