import { expect, test } from '@playwright/test'

import { login } from './helpers.mjs'

// Регрессия #76228431: единичный сбой фонового /script/dashboard не должен
// красить левую панель и терять последнюю сводку.
test('Aurora: одиночный сбой dashboard не красит панель и не теряет сводку', async ({ page }) => {
    test.setTimeout(60_000)
    await login(page, 'dashboard-transient')
    await expect(page.locator('.plates-container').first()).toBeVisible({ timeout: 15_000 })

    const color = () => page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--prim-color'))
    expect(await color()).toBe('var(--def-color)')

    let calls = 0
    await page.route('**/script/dashboard', async (route) => {
        calls += 1
        if (calls === 1)
            return route.fulfill({ status: 503, body: 'device is busy' })
        return route.continue()
    })

    // первый фоновый опрос срывается, но сводка и цвет остаются
    await expect.poll(() => calls, { timeout: 10_000 }).toBeGreaterThanOrEqual(1)
    await page.waitForTimeout(500)
    expect(await color()).toBe('var(--def-color)')
    await expect(page.locator('.plates-container').first()).toBeVisible({ timeout: 1000 })

    // следующий успешный опрос сохраняет обычный цвет и данные
    await expect.poll(() => calls, { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
    expect(await color()).toBe('var(--def-color)')
    await expect(page.locator('.footer')).toContainText('Donyx iRM')
})
