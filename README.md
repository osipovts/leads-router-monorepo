# Leads Router

Бэкенд для приёма лид-форм и доставки заявок в PostgreSQL, Telegram, email и HTTP-приёмники. В монорепо также входит
демо-фронтенд (`apps/frontend`).

## Архитектура

```text
[ Gateway ] ──► [ BullMQ / Redis ] ──► [ Router ]
                                           │
       ┌────────────┬──────────────┬───────┴──────┐
       ▼            ▼              ▼              ▼
    [ DB ]     [ Telegram ]    [ Email ]      [ HTTP ] ──► [ Gateway: каскад ]
```

* [apps/gateway](apps/gateway/README.md) — HTTP API, валидация, rate limiting, капча, постановка задач в Redis.
* [apps/router](apps/router/README.md) — воркер очереди и адаптеры доставки.
* [apps/e2e](apps/e2e/README.md) — интеграционные тесты полного пути лида через testcontainers.
* `apps/frontend` — демо-приложение (Vite + React) для ручной проверки формы и капчи.

## Каскад

В `HTTP_LEAD_DELIVERY_ENDPOINTS` можно указать `POST /api/v1/leads` другого инстанса и выстроить цепочку. Типичный
сценарий — входной узел сохраняет лид в PostgreSQL и пересылает его через HTTP-адаптер на зарубежный инстанс для
отправки в Telegram.

## Быстрый запуск

```bash
git clone https://github.com/osipovts/leads-router-monorepo.git
cd leads-router-monorepo

cp .env.example .env                        # инфраструктура и порты
cp apps/gateway/.env.example apps/gateway/.env # API, rate limit, Swagger, капча, BullMQ
cp apps/router/.env.example apps/router/.env   # адаптеры доставки

docker compose up --build
```

После запуска доступны:

* фронтенд: <http://localhost:5173> (порт задаётся `FRONTEND_FORWARD_PORT`);
* Swagger UI: <http://localhost:3000/docs> (включается `APP_SWAGGER_ENABLE=true`);
* Bull Dashboard: <http://localhost:4000>.

Healthcheck: `gateway` отвечает на `GET /health` (`503`, пока нет соединения с Redis), `router` обновляет
`/tmp/router-heartbeat`. `docker-compose.yml` предназначен только для локального демо.

## Фронтенд

Три маршрута для проверки капчи:

* `/none` (и `/`) — `CAPTCHA_PROVIDER=none`;
* `/google` — `CAPTCHA_PROVIDER=google` (нужен `VITE_GOOGLE_CAPTCHA_SITE_KEY`);
* `/yandex` — `CAPTCHA_PROVIDER=yandex` (нужен `VITE_YANDEX_CAPTCHA_SITE_KEY`).

## Проверки

```bash
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:e2e
```
