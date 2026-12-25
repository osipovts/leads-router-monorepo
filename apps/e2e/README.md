# E2E

Интеграционные тесты полного пути лида: `gateway` → `BullMQ / Redis` → `router` → адаптеры доставки.

## Запуск

```bash
pnpm test:e2e
```

Нужен запущенный Docker: `testcontainers` сам поднимает `postgres:18-alpine` и `redis:8-alpine` и удаляет их после
прогона.

## Устройство

* **Окружение**: одна точка входа `src/leads.e2e-spec.ts` один раз в `beforeAll` поднимает контейнеры, применяет
  `prisma migrate deploy`, запускает синки, две реплики `gateway` (in-process HTTP на случайном порту) и `router`
  (application context). Наборы лежат в `src/suites/*.suite.ts`; `shutdown.suite.ts` идёт последним, так как закрывает
  `router`.
* **Изоляция**: каждый тест шлёт лид с уникальным `contact` и фильтрует результаты по нему.
* **Проверка доставки**:
  * `database` — запрос через `PrismaService`;
  * `http` — локальный HTTP-синк;
  * `console` — шпион на `Logger.prototype`;
  * `telegram` — перехват `globalThis.fetch` (реальный клиент и транспорт сохраняются);
  * `email` — локальный SMTP-синк и `mailparser`.
* **Асинхронность**: завершение задач ожидается через `waitFor`.

## Детали реализации

* `NODE_OPTIONS=--experimental-vm-modules` нужен для запуска ESM-пакета Nest 12 из CJS-рантайма Jest.
* `@nestjs/common`, `@nestjs/core`, `@nestjs/swagger` и их peer-зависимости зафиксированы на тех же точных версиях,
  что в `gateway` и `router`, чтобы pnpm не плодил копии в одном процессе. Тест
  `shares one Nest instance with gateway and router` проверяет это автоматически.
