# Композитные e2e-тесты Aurora

Одни и те же сценарии гоняются на двух сборках прод-Авроры через
`aurora-demo`:

- **vue2** — ветка `compressed` (Vue 2, текущая прод-сборка);
- **vue3** — ветка `vue3`.

Отдельных тестов под версию нет: сценарии общие. Различия, найденные в Vue 3,
исправляются в `Desktop/aurora`; баги Vue 2 фиксируются в Kaiten и после
исправления в `compressed` проверяются теми же сценариями.

## Сборки

По умолчанию Playwright берёт фронтенды из `frontend/vue2` и `frontend/vue3`
(эти каталоги в git не входят). Vue 2 собирается из `compressed`; актуальные
исправления уже в ветке, патчи не применяются. Можно указать готовые `dist` напрямую:

```sh
AURORA_VUE2_DIST=/path/to/vue2/dist \
AURORA_VUE3_DIST=/path/to/vue3/dist \
npx playwright test
```

Vue 2 (`compressed`):

```sh
git archive compressed | tar -x -C /tmp/aurora-vue2
cd /tmp/aurora-vue2
npm ci
NODE_OPTIONS=--openssl-legacy-provider npx vue-cli-service build
```

Vue 3 (`vue3`):

```sh
cd /Users/artnavsegda/Desktop/aurora
npm run build
```

Копирование в демо-репозиторий:

```sh
scripts/prepare-e2e-frontends.sh /path/to/vue2/dist /path/to/vue3/dist
```

## Запуск

```sh
npm install
npx playwright install chromium

npm run test:e2e          # оба проекта
npm run test:e2e:vue2     # только Vue 2
npm run test:e2e:vue3     # только Vue 3
npm run test:e2e:adversarial  # только испытательные схемы /test/*
```

Playwright сам поднимает два демо-бэкенда: `8102` (Vue 2) и `8103` (Vue 3)
на одном наборе схем и фикстур.

## Что покрыто

- `00-schema-sweep` — все схемы открываются без ошибок в консоли;
- `01-login-dashboard` — вход, сводка, прямой переход на `/ip/interface`;
- `02-text-input` — ввод с паузой не теряет пробел;
- `03-validation` — ошибка формы блокирует Apply, после исправления Apply работает;
- `04-modificator` — новая секция видит `modificator` (`type=static` → IP Address);
- `05-cue` — `@cue` заполняет список source;
- `06-journal` — поток журнала показывает строки и дописывает новые;
- `07-stream` — потоковый ping выводит результат в окно действия;
- `08-schema-business` — проход по всем схемам: видимые ошибки полей и ошибки
  консоли; известных расхождений схема/данные нет, новые считаются регрессией;
- `11-session-commit` — @cue 403 выводит на login; неуспешный commit
  не теряет changes/commited;
- `12-validation-pending` — Vue 2 Apply ждёт завершения `@set`;
- `13-check-connection` — reboot/upgrade с `waitForDisconnect`: окно не
  закрывается ни по первому успеху, ни после одиночного сбоя опроса; только
  после двух подряд сбоев и возврата устройства;
- `14-dashboard-transient` — единичный сбой `/script/dashboard` не красит
  панель и не теряет последнюю сводку;
- `15-dashboard-layout` — длинный `iccid` не выходит за плитку dashboard;
- `16-ipsec-status-layout` — длинные `local-ts`/`remote-ts` переносятся
  внутри колонки, а не обрезаются в таблице ipsec status;
- `17-wireless-open-sets` — открытие wireless adapter не отправляет `@set`
  без действий пользователя (открытый баг `#67199475`, `test.fail`);
- `18-schema-fields` — `vipnetclient install` требует `keyfile`/`password`,
  `serial-port` показывает NTRIP-поля по ключу `ntripclient-installed`;
- `09-adversarial-schemas` — испытательные схемы `/test/*`: битый regexp,
  массивы без `items`, битые `$ref`, пустой `enum`, `modificator` на
  несуществующем поле, `cue`, `!` без `enableInvert`, зависимая валидация,
  actions (форма, confirm, поток, blob, без схемы).
  Схемы и данные — в `test-schemas/` и `fixtures/test-schemas.json`; включаются
  через `DEMO_TEST_SCHEMAS=1` (Playwright выставляет флаг сам).

## Открытые известные баги

- `#67199475` — при открытии `/wireless/adapter` значения с cue-списками
  (`channels`, `htmode`) временно невалидны, пока не загрузился `enum`.
  Снятие этой ошибки `SectionOption.updated()` принимает за правку
  пользователя и шлёт повторный `@set`. `e2e/17-wireless-open-sets`
  помечен `test.fail`; после исправления маркер нужно снять.

## Ранее известные баги Vue 2

Закрыты в `compressed` (а `#74862021`, `#76228431` и `#52393585` —
ещё и в `vue3`), `test.fail` снят:

- `#75554667` — пробел между словами при дебаунсе `TextElement` (`659ccc1`);
- `#75512469` — Apply не видел ошибок формы (`7150ee2`);
- `#75562223` — `BoolElement` писал в скалярные значения (`7145a01`) и
  `validator` падал на битом `pattern` (`538baac`);
- `#74862021` — окно reboot/upgrade закрывалось по первому успешному опросу,
  не дожидаясь потери и возврата устройства;
- `#76228431` — единичный сбой фонового опроса сводки красил панель и терял
  последнюю сводку;
- `#52393585` — длинные `local-ts`/`remote-ts` в `/tunnel/ipsec/status`
  обрезались ellipsis, теперь переносятся внутри колонки.

Патчи в `patches/aurora-vue2-*.patch` оставлены только для старых сборок.

## Halo

Halo (`donyx/main`) — отдельный Svelte-клиент, поэтому у него свой конфиг и
селекторы: `playwright.halo.config.mjs`, `e2e/halo/`. Запуск:

```sh
HALO_DIST=/Users/artnavsegda/Documents/GitHub/donyx/dist \
  npm run test:e2e:halo
```

Общие бизнес-сценарии продублированы в `e2e/10-halo-parity.spec.mjs` для
Aurora Vue 2/Vue 3. Список известных недоработок Halo — в `e2e/halo/README.md`.

## Ошибки самих схем

Статический разбор: `node scripts/check-schemas.mjs --all` (или
`npm run check:schemas`). Юнит-тесты на реальных схемах лежат в
`aurora-vue2-tests/tests/schemas` и `aurora-vue3-tests/tests/schemas`:
валидаторы, `Sch`, рендер каждого поля, данные фикстур.

Найденные ошибки и предложения по исправлению: `e2e/SCHEMA-ISSUES.md`,
карточка Kaiten `#75557467`.

`08-schema-business` не знает известных расхождений: схемы синхронизированы
с правками `irzos-feeds`, новые ошибки полей или консоли считаются регрессией.

Испытательная схема `bad-regexp`: `validator` больше не бросает `SyntaxError`
на невалидном `pattern` — исправлено и в Vue 2 (`compressed`), и в Vue 3.

## Правки демо-бэкенда

`journal` раньше закрывался сразу после чтения тела POST: `request.raw.on('close')`
в Node срабатывает по завершении запроса, а не при отключении клиента. Теперь
поток закрывается по `reply.raw.on('close')`, а регрессию ловит
`test/http.test.mjs`.
