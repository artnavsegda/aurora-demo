import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { applyFixtureOverlays, parseFixturePaths } from './fixture-overlay.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')

// Профиль демо: без переменной — текущий Donyx iRM, с DEMO_PROFILE —
// отдельный набор schemas/fixtures из profiles/<name>.
const profile = process.env.DEMO_PROFILE || ''
if (profile && !/^[a-z0-9._-]+$/i.test(profile))
    throw new Error(`invalid DEMO_PROFILE: ${profile}`)
const profileRoot = profile ? path.join(root, 'profiles', profile) : root
if (profile && !fs.existsSync(profileRoot))
    throw new Error(`unknown DEMO_PROFILE: ${profile}`)
const fixturesDir = path.join(profileRoot, 'fixtures')

export const PROFILE = profile || 'donyx-irm'
export const SCHEMA_ROOT = path.join(profileRoot, 'schemas')

export const fixture = JSON.parse(
    fs.readFileSync(path.join(fixturesDir, 'fixtures.json'), 'utf8'),
)

// Сводка снята с устройства вместе с @get/status: состав секций (device,
// hardware, temperature, mobile, interface, ipsec) у Donyx отличается от R50.
const dashboardFile = path.join(fixturesDir, 'dashboard.json')
export let dashboardFixture = fs.existsSync(dashboardFile)
    ? JSON.parse(fs.readFileSync(dashboardFile, 'utf8'))
    : []

// Дополнительные фикстуры из DEMO_FIXTURES/--fixtures накладываются на профиль.
export const FIXTURE_FILES = parseFixturePaths(process.env.DEMO_FIXTURES)
if (FIXTURE_FILES.length) {
    const merged = applyFixtureOverlays(fixture, dashboardFixture, FIXTURE_FILES)
    dashboardFixture = merged.dashboard
}

// Испытательные схемы (/test/...): подключаются только для тестового прогона,
// чтобы не появляться в обычном демо.
const testFixtureFile = path.join(root, 'fixtures', 'test-schemas.json')
const testFixture = process.env.DEMO_TEST_SCHEMAS === '1' && fs.existsSync(testFixtureFile)
    ? JSON.parse(fs.readFileSync(testFixtureFile, 'utf8'))
    : null

if (testFixture) {
    fixture.list = [...(fixture.list || []), ...(testFixture.list || [])]
    fixture.hidden = [...(fixture.hidden || []), ...(testFixture.hidden || [])]
    fixture.data = { ...(fixture.data || {}), ...(testFixture.data || {}) }
}

export const TEST_SCHEMAS_ENABLED = Boolean(testFixture)

export const HOSTNAME = fixture.hostname || 'Router'
export const MODEL = fixture.model || 'Donyx iRM'
export const SCHEMA_LIST = Array.isArray(fixture.list) ? fixture.list : []
export const SCHEMA_HIDDEN = Array.isArray(fixture.hidden) ? fixture.hidden : []
export const SCHEMA_PATHS = new Set([...SCHEMA_LIST, ...SCHEMA_HIDDEN])

// данные схемы: глубокая копия, чтобы сессии не делили объекты
export function cloneData(pathname) {
    const entry = fixture.data[pathname]
    if (!entry || !entry.get || typeof entry.get !== 'object')
        return {}
    return structuredClone(entry.get)
}

export function fixtureStatus(pathname, section) {
    const entry = fixture.data[pathname]
    if (!entry)
        return undefined

    if (section != null) {
        // в слепке записи лежат по ключу конфига; _section у фронта — тоже ключ
        if (entry.records && Object.prototype.hasOwnProperty.call(entry.records, section))
            return structuredClone(entry.records[section])

        // на всякий случай — по namesake
        const row = entry.get && entry.get[section]
        if (row) {
            const schema = schemaFor(pathname)
            const namesake = schema && schema.namesake
            if (namesake && row[namesake] != null) {
                for (const [key, rec] of Object.entries(entry.records || {})) {
                    if (entry.get[key] && String(entry.get[key][namesake]) === String(row[namesake]))
                        return structuredClone(rec)
                }
            }
            return undefined
        }
        return undefined
    }

    return entry.status === undefined || entry.status === null
        ? undefined
        : structuredClone(entry.status)
}

// ленивая загрузка схемы для метаданных (namesake, actions)
const schemaCache = new Map()
const testSchemasRoot = path.join(root, 'test-schemas')

export function schemaFor(pathname) {
    if (schemaCache.has(pathname))
        return schemaCache.get(pathname)

    let schema = null
    try {
        const file = pathname.startsWith('/test/')
            ? path.join(testSchemasRoot, pathname.slice('/test/'.length) + '.json')
            : path.join(SCHEMA_ROOT, pathname.replace(/^\//, '') + '.json')
        schema = JSON.parse(fs.readFileSync(file, 'utf8'))
    } catch (e) {
        schema = null
    }
    schemaCache.set(pathname, schema)
    return schema
}

export function allPaths() {
    return Object.keys(fixture.data)
}
