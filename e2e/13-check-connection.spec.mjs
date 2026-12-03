import { expect, test } from '@playwright/test'

import { login, open } from './helpers.mjs'

// Регрессия #74862021: reboot/upgrade отвечают до реального ухода устройства.
// С waitForDisconnect окно не должно закрываться ни по первому успешному
// опросу, ни после единичного транспортного сбоя: сначала ждём устойчивую
// потерю связи, затем возврат.
async function prepare(page) {
    await page.route('**/schema/**/management.json', async (route) => {
        const res = await route.fetch()
        const json = await res.json()
        json.actions.reboot.checkConnection = {
            timeout: 8,
            delay: 1,
            waitForDisconnect: true,
            text: 'The device is rebooting. Please wait',
        }
        await route.fulfill({ response: res, json })
    })

    await login(page, 'check-connection-reboot')
    await open(page, '/system/management')

    const reboot = page.locator('.action-btn').filter({ hasText: /^\s*reboot\s*$/i })
    await reboot.click()
    await page.locator('.action-btn').filter({ hasText: /^\s*ok\s*$/i }).click()
    return page.locator('.blocker')
}

test('Aurora: одиночный сбой опроса не закрывает окно reboot', async ({ page }) => {
    test.setTimeout(60_000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

    let started = false
    let attempts = 0
    await page.route('**/script/dashboard', async (route) => {
        if (!started)
            return route.continue()
        attempts += 1
        if (attempts === 2)
            return route.fulfill({ status: 503, body: 'transient' })
        return route.continue()
    })

    const blocker = await prepare(page)
    started = true

    await expect(blocker).toBeVisible({ timeout: 10_000 })
    // 1 — успех, 2 — единичный сбой, 3 — снова успех: устройство не уходило
    await expect.poll(() => attempts, { timeout: 30_000 }).toBeGreaterThanOrEqual(3)
    await expect(blocker).toBeVisible()
    expect(errors).toEqual([])
})

test('Aurora: окно reboot закрывается после устойчивой потери и возврата', async ({ page }) => {
    test.setTimeout(90_000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

    let started = false
    let attempts = 0
    await page.route('**/script/dashboard', async (route) => {
        if (!started)
            return route.continue()
        attempts += 1
        // 1: старая система ещё отвечает
        if (attempts === 1)
            return route.continue()
        // 2-3: устройство ушло (два подряд неуспешных опроса)
        if (attempts <= 3)
            return route.fulfill({ status: 503, body: 'device is down' })
        // 4: устройство вернулось — окно закрывается
        return route.continue()
    })

    const blocker = await prepare(page)
    started = true

    await expect(blocker).toBeVisible({ timeout: 10_000 })

    await expect.poll(() => attempts, { timeout: 35_000 }).toBeGreaterThanOrEqual(3)
    await expect(blocker).toBeVisible()

    await expect.poll(() => attempts, { timeout: 25_000 }).toBeGreaterThanOrEqual(4)
    await expect(blocker).toHaveCount(0, { timeout: 10_000 })
    await expect(page).toHaveURL(/#\/(dashboard)?$/, { timeout: 10_000 })
    expect(errors).toEqual([])
})
