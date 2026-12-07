import { expect, test } from '@playwright/test'

import { collectErrors, login, open } from './helpers.mjs'

// #67199475: при открытии /wireless/adapter поля с cue-списками
// (channels, htmode) временно невалидны, пока enum не загрузился.
// Когда ошибка снимается, SectionOption.updated() принимает это за
// исправление пользователя и шлёт @set, хотя значение не меняли.
// Тест фиксирует открытый баг; после исправления test.fail нужно снять.
test('Aurora: открытие wireless adapter не отправляет @set без действий пользователя', async ({ page }) => {
    test.fail(true, 'известно: открытие wireless adapter повторно отправляет channels/htmode')
    const errors = collectErrors(page)

    const sets = []
    page.on('request', (r) => {
        if (!r.url().includes('@set,/wireless/adapter'))
            return
        try {
            const body = JSON.parse(r.postData() || '{}')
            sets.push({
                option: body.data && body.data._option,
                value: body.data && body.data._value,
            })
        } catch (e) {
            sets.push({ option: undefined, value: undefined })
        }
    })

    await login(page, 'wireless-open-sets')
    await open(page, '/wireless/adapter')

    const radio0 = page.locator('.patternProperties .property').first()
    await expect(radio0).toBeVisible({ timeout: 15_000 })
    await radio0.click()

    const channels = page.locator('.schema-element.channels')
    const htmode = page.locator('.schema-element.htmode')
    await expect(channels).toBeVisible({ timeout: 10_000 })
    await expect(htmode).toBeVisible({ timeout: 10_000 })

    // дать cue-запросам завершиться и полям — снять временные ошибки
    await page.waitForTimeout(5000)

    expect(sets).toEqual([])
    expect(errors).toEqual([])
})
