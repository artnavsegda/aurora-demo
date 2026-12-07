# Профили демо

Каталог профиля содержит собственные `schemas/` и `fixtures/`:

- без `DEMO_PROFILE` используется корневой набор Donyx iRM;
- `DEMO_PROFILE=r2-irzos-1.1` — стабильный irzOS 1.1 на R2 (RL22w, MediaTek).

Запуск:

```sh
DEMO_PROFILE=r2-irzos-1.1 \
  FRONTEND_DIST=/path/to/irz/dist npm start
```

Профиль подключается только на чтение; корневые схемы и фикстуры Donyx не меняются.
