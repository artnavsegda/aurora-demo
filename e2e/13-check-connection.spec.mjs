import { expect, test } from '@playwright/test'

import { login, open } from './helpers.mjs'

// Регрессия #74862021: reboot/upgrade отвечают до реального ухода устройства.
// С waitForDisconnect окно не должно закрываться по первому успешному опросу:
// сначала ждём потерю связи, затем возврат.
test('Aurora: окно reboot ждёт потери и возврата устройства', async ({ page }) => {
    test.setTimeout(60_000)

    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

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

    let started = false
    let attempts = 0
    await page.route('**/script/dashboard', async (route) => {
        if (!started)
            return route.continue()

        attempts += 1
        // 1: старая система ещё отвечает — окно должно остаться
        if (attempts === 1)
            return route.continue()
        // 2: устройство ушло
        if (attempts === 2)
            return route.fulfill({ status: 503, body: 'device is down' })
        // 3: устройство вернулось — окно закрывается
        return route.continue()
    })

    const reboot = page.locator('.action-btn').filter({ hasText: /^\s*reboot\s*$/i })
    await reboot.click()
    await page.locator('.action-btn').filter({ hasText: /^\s*ok\s*$/i }).click()
    started = true

    const blocker = page.locator('.blocker')
    await expect(blocker).toBeVisible({ timeout: 10_000 })

    // первый опрос уже прошёл успешно, но окно ещё на экране
    await expect.poll(() => attempts, { timeout: 10_000 }).toBeGreaterThanOrEqual(1)
    await page.waitForTimeout(500)
    await expect(blocker).toBeVisible()

    // дождались 503 и следующего успешного опроса
    await expect.poll(() => attempts, { timeout: 25_000 }).toBeGreaterThanOrEqual(3)
    await expect(blocker).toHaveCount(0, { timeout: 10_000 })
    await expect(page).toHaveURL(/#\/(dashboard)?$/, { timeout: 10_000 })
    expect(errors).toEqual([])
})
