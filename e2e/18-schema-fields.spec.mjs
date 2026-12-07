import { expect, test } from '@playwright/test'

import { collectErrors, login, open } from './helpers.mjs'

test('vipnetclient: install требует keyfile и password, а не url', async ({ page }) => {
    const errors = collectErrors(page)
    await login(page, 'schema-vipnet')
    await open(page, '/service/vipnetclient')

    await page.locator('.action-btn').filter({ hasText: /^\s*install\s*$/i }).click()
    await expect(page.locator('.popUpWindow')).toBeVisible()

    await expect(page.locator('.schema-element.keyfile')).toBeVisible()
    await expect(page.locator('.schema-element.password')).toBeVisible()
    await expect(page.locator('.schema-element.url')).toHaveCount(0)

    await expect(page.locator('.schema-element.keyfile .element-error-description'))
        .toContainText('value required')
    await expect(page.locator('.schema-element.password .element-error-description'))
        .toContainText('value required')

    const ok = page.locator('.popUpWindow .action-btn').filter({ hasText: /^\s*OK\s*$/i })
    // пустые обязательные поля не должны отправлять действие
    await ok.dispatchEvent('click')
    await page.waitForTimeout(300)
    await expect(page.locator('.popUpWindow')).toBeVisible()
    await expect(page.locator('.schema-element.keyfile .element-error-description'))
        .toContainText('value required')

    await expect(page.locator('.schema-element.keyfile select option[value="zerotier.identity"]'))
        .toHaveCount(1, { timeout: 10_000 })
    await page.locator('.schema-element.keyfile select').selectOption('zerotier.identity')
    await page.locator('.schema-element.password input').fill('secret')
    await expect(page.locator('.schema-element.keyfile .element-error-description')).toHaveCount(0)
    await expect(page.locator('.schema-element.password .element-error-description')).toHaveCount(0)

    await page.locator('.popUpWindow .action-btn').filter({ hasText: /^\s*close\s*$/i }).click()
    await expect(page.locator('.popUpWindow')).toHaveCount(0)
    expect(errors).toEqual([])
})

test('serial-port: при ntripclient-installed=true поля NTRIP видны', async ({ page }) => {
    const errors = collectErrors(page)
    await login(page, 'schema-serial-on')
    await open(page, '/peripheral/serial-port')

    const rows = page.locator('.patternProperties .property')
    await expect(rows).toHaveCount(2, { timeout: 15_000 })
    await rows.first().click()

    await expect(page.locator('.schema-element.mode select')).toHaveValue('ntripclient')
    await expect(page.locator('.schema-element.mode select option[value="ntripclient"]')).toHaveCount(1)
    for (const name of [
        'ntrip-mode', 'ntrip-mountpoint', 'ntrip-user', 'ntrip-password',
        'ntrip-nmea', 'ntrip-bitrate', 'ntrip-initudp', 'ntrip-udpport',
        'ntrip-proxyhost', 'ntrip-protocol',
    ])
        await expect(page.locator('.schema-element.' + name)).toBeVisible()

    expect(errors).toEqual([])
})

test('serial-port: при ntripclient-installed=false поля NTRIP скрыты', async ({ page }) => {
    const errors = collectErrors(page)
    await login(page, 'schema-serial-off')
    await open(page, '/peripheral/serial-port')

    const rows = page.locator('.patternProperties .property')
    await expect(rows).toHaveCount(2, { timeout: 15_000 })
    await rows.nth(1).click()

    await expect(page.locator('.schema-element.mode select')).toHaveValue('client')
    await expect(page.locator('.schema-element.mode select option[value="ntripclient"]')).toHaveCount(0)
    for (const name of ['ntrip-mode', 'ntrip-mountpoint', 'ntrip-user'])
        await expect(page.locator('.schema-element.' + name)).not.toBeVisible()

    expect(errors).toEqual([])
})
