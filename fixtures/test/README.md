# Test fixtures

Стабильный набор фикстур для unit/e2e-тестов. Не обновляется при снятии
демо-слепков для Docker-образов: они лежат в `profiles/<profile>/` или в
отдельном комплекте.

Тесты подключают его через `DEMO_FIXTURES`:
`fixtures/test/fixtures.json,fixtures/test/dashboard.json`.
