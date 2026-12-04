import { expect, test } from '@playwright/test'

import { login } from './helpers.mjs'

// Истёкшая сессия: 401 прилетает волнами (после входа приложение сразу шлёт схемы и
// сводку), но тост и возврат ко входу должны случиться один раз — иначе на форме входа
// копится стек одинаковых «Session expired».
test('Halo: истёкшая сессия — один тост и возврат ко входу', async ({ page }) => {
    await login(page, 'halo-session-expiry')

    // все запросы к бэкенду — 401; ответы волнами: первый 401 разлогинивает, следующие
    // приходят уже после сброса сессии — на старом коде каждый давал свой тост
    let wave = 0
    await page.route(/\/(wrapper\.uc|script\/(wrapper|dashboard))/, async (route) => {
        const delay = 400 * ++wave
        await new Promise((resolve) => setTimeout(resolve, delay))
        await route.fulfill({
            status: 401,
            contentType: 'text/plain',
            body: 'Session expired',
        })
    })

    // повторный вход под моком: сразу после него приложение шлёт пачку запросов
    await page.reload()
    const inputs = page.locator('input')
    await inputs.nth(0).fill('halo-session-expiry')
    await inputs.nth(1).fill('demo')
    await page.getByRole('button', { name: /sign in/i }).click()

    const toasts = page.locator('.toast-stack .toast')
    await expect(toasts.first()).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible()

    // дать долететь запросам, которые были в полёте до разлогина
    await page.waitForTimeout(1_500)

    await expect(toasts).toHaveCount(1)
    await expect(toasts.first()).toContainText(/session expired|access denied/i)
})
