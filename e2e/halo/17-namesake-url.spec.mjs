import { expect, test } from '@playwright/test'

import { login, open } from './helpers.mjs'

// Адрес секции — имя записи (namesake: _index, bridge0…), как в шапке и таблице,
// а не ключ конфига (drop_banned_ips). Ссылка по имени открывает ту же запись,
// старая ссылка по ключу приводится к имени.
test('Halo: имя записи в адресе секции', async ({ page }) => {
    await login(page, 'halo-namesake')

    // ключ drop_banned_ips, имя (_index) — 0
    await page.evaluate(() => {
        location.hash = '#/firewall/filter/0'
    })
    await expect(page.locator('body')).toContainText('/ firewall filter 0', {
        timeout: 15_000,
    })
    await page.waitForTimeout(800)
    await expect(page).toHaveURL(/#\/firewall\/filter\/0$/)

    // старая ссылка с ключом конфига приводится к имени
    await page.evaluate(() => {
        location.hash = '#/firewall/filter/drop_banned_ips'
    })
    await expect(page).toHaveURL(/#\/firewall\/filter\/0$/, { timeout: 10_000 })

    // переход в другую запись: в адресе её имя (_index), а не ключ
    await open(page, '/firewall/filter')
    const row = page.locator('tr').filter({ hasText: 'forward' }).first()
    await expect(row).toBeVisible({ timeout: 15_000 })
    await row.click()

    await expect(page).toHaveURL(/#\/firewall\/filter\/1$/, { timeout: 10_000 })
    await expect(page.locator('body')).toContainText('/ firewall filter 1')
})
