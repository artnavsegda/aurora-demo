import { expect, test } from '@playwright/test'

import { login } from './helpers.mjs'

// Регрессия #37895574: длинный iccid/imsi не должен вылезать за плитку
// dashboard и обрезаться overflow: hidden.
test('Aurora: длинный iccid остаётся внутри плитки dashboard', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 })

    const iccid = '89860012345678901234567890123456789012345678901234567890123456789012345678901234'
    await page.route('**/script/dashboard', async (route) => {
        const res = await route.fetch()
        const json = await res.json()
        const mobile = Array.isArray(json) ? json.find((p) => p.label === 'mobile') : undefined
        for (const modem of mobile?.items || []) {
            for (const item of modem.items || []) {
                if (item.label === 'iccid')
                    item.value = iccid
            }
        }
        await route.fulfill({ response: res, json })
    })

    await login(page, 'dashboard-layout')
    await expect(page.locator('.plates-container').first()).toBeVisible({ timeout: 15_000 })

    const plate = page.locator('.plate').filter({ hasText: 'iccid' }).first()
    const value = plate.locator('.item').filter({ hasText: 'iccid' }).locator('.value').last()
    await expect(value).toHaveText(iccid)

    const [plateBox, valueBox] = await Promise.all([plate.boundingBox(), value.boundingBox()])
    expect(plateBox).not.toBeNull()
    expect(valueBox).not.toBeNull()
    expect(valueBox.x + valueBox.width).toBeLessThanOrEqual(plateBox.x + plateBox.width + 1)

    const plateMetrics = await plate.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
    const valueMetrics = await value.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
    expect(plateMetrics.scroll).toBeLessThanOrEqual(plateMetrics.client + 1)
    expect(valueMetrics.scroll).toBeLessThanOrEqual(valueMetrics.client + 1)
})
