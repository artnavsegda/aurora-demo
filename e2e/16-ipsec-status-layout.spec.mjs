import { expect, test } from '@playwright/test'

import { collectErrors, login, open } from './helpers.mjs'

// #52393585: длинные local-ts/remote-ts не помещаются в колонки таблицы
// ipsec status и обрезаются ellipsis. Тест фиксирует ожидаемое поведение —
// значение видно целиком, — а test.fail отмечает известный баг. Когда
// таблица начнёт переносить или расширять колонки, тест станет
// неожиданно проходящим, и маркер нужно будет снять.
test('Aurora: длинные значения в ipsec status не обрезаются', async ({ page }) => {
    test.fail(true, 'известно: длинные значения в таблице ipsec status обрезаются')
    await page.setViewportSize({ width: 1919, height: 800 })
    const errors = collectErrors(page)

    const row = {
        'local-id': '192.168.13.1',
        'remote-id': '192.168.13.2',
        uptime: '3197',
        association: 'pptp-server-association',
        'local-ts': ['192.168.13.1/32[tcp/172.16.0.1]', '192.168.13.1/32[gre]'],
        'remote-ts': ['192.168.13.2/32[tcp/172.16.0.2]', '192.168.13.2/32[gre]'],
        'rx-tx': '17420/17168',
    }
    await page.route(/\/script\/wrapper\?@get,\/tunnel\/ipsec\/status/, (route) => route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ '1': row }),
    }))

    await login(page, 'ipsec-status-layout')
    await open(page, '/tunnel/ipsec/status')

    const first = page.locator('.patternProperties .property').first()
    await expect(first).toBeVisible({ timeout: 15_000 })

    const localTs = first.locator('.caption.element.local-ts .caption-element-value').first()
    const remoteTs = first.locator('.caption.element.remote-ts .caption-element-value').first()
    await expect(localTs).toHaveText('192.168.13.1/32[tcp/172.16.0.1]')
    await expect(remoteTs).toHaveText('192.168.13.2/32[tcp/172.16.0.2]')

    const clipped = await first.locator('.caption.element').evaluateAll((els) => els
        .map((el) => {
            const value = el.querySelector('.caption-element-value')
            const column = [...el.classList]
                .filter((name) => name !== 'caption' && name !== 'element')
                .join(' ')
            return {
                column,
                text: value ? value.innerText.trim() : '',
                scroll: value ? value.scrollWidth : 0,
                client: value ? value.clientWidth : 0,
            }
        })
        .filter((cell) => cell.scroll > cell.client + 1))

    expect(clipped).toEqual([])
    expect(errors).toEqual([])
})
