import fs from 'node:fs'
import path from 'node:path'

/** Разбирает список путей из env/CLI: "a.json,b.json" или массив. */
export function parseFixturePaths(value) {
    if (!value)
        return []
    const list = Array.isArray(value) ? value : String(value).split(',')
    return list.map((item) => String(item).trim()).filter(Boolean)
}

function readFixtureFile(file) {
    const full = path.resolve(file)
    if (!fs.existsSync(full))
        throw new Error(`fixture file not found: ${file}`)
    try {
        return JSON.parse(fs.readFileSync(full, 'utf8'))
    } catch (err) {
        throw new Error(`invalid fixture JSON ${file}: ${err.message}`)
    }
}

function mergeList(current, extra, file) {
    if (extra === undefined)
        return current
    if (!Array.isArray(extra))
        throw new Error(`"list"/"hidden" must be an array in ${file}`)
    return [...new Set([...(current || []), ...extra])]
}

/**
 * Накладывает JSON-файлы фикстур на базовый профиль.
 *
 * Формат файла:
 * - объект в форме fixtures/fixtures.json (source/hostname/model/serial/
 *   list/hidden/data) и, опционально, dashboard;
 * - либо массив — это dashboard (формат fixtures/dashboard.json).
 *
 * Файлы применяются по порядку: data перезаписывается по путям, list/hidden
 * объединяются, dashboard берётся из последнего файла, где он есть.
 */
export function applyFixtureOverlays(fixture, dashboard, files) {
    let resultDashboard = dashboard

    for (const file of files) {
        const data = readFixtureFile(file)
        if (Array.isArray(data)) {
            resultDashboard = data
            continue
        }
        if (!data || typeof data !== 'object')
            throw new Error(`fixture must be an object or array: ${file}`)

        const patch = data.fixtures && typeof data.fixtures === 'object'
            ? data.fixtures
            : data

        if (data.dashboard !== undefined) {
            if (!Array.isArray(data.dashboard))
                throw new Error(`"dashboard" must be an array in ${file}`)
            resultDashboard = data.dashboard
        }

        if (patch.list !== undefined)
            fixture.list = mergeList(fixture.list, patch.list, file)
        if (patch.hidden !== undefined)
            fixture.hidden = mergeList(fixture.hidden, patch.hidden, file)
        if (patch.data !== undefined) {
            if (!patch.data || typeof patch.data !== 'object' || Array.isArray(patch.data))
                throw new Error(`"data" must be an object in ${file}`)
            fixture.data = { ...(fixture.data || {}), ...patch.data }
        }
        for (const key of ['source', 'hostname', 'model', 'serial']) {
            if (patch[key] !== undefined)
                fixture[key] = patch[key]
        }
    }

    return { fixture, dashboard: resultDashboard }
}
