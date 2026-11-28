# Configurable Captcha Verification for Lead Submission

* **Author:** Osipov
* **Date:** 2026-11-29
* **Status:** Reviewed

## The Problem

Эндпоинт приёма лидов (`POST /api/v1/leads`) в `apps/gateway` сейчас не защищён капчей — перед ним стоит только базовый rate-limiting (`@nestjs/throttler`). Бэкенд планируется разворачивать как самостоятельные инстансы для разных заказчиков, и у каждого заказчика могут быть свои ограничения по выбору капча-провайдера (например, доступность сервисов Google в РФ или требования безопасности).

Если зашить одного провайдера в код `gateway`, под каждого нового заказчика придётся делать правки в коде и поддерживать форки. Одновременно жёсткая блокировка лидов при сетевых сбоях или деградации внешнего провайдера капчи приведёт к прямой потере заявок и конверсии.

## Overview

Добавить в `apps/gateway` настраиваемую проверку капчи только для эндпоинта `POST /api/v1/leads`. Выбор активного провайдера задаётся административно через переменные окружения на уровне инстанса (`none`, `google` reCAPTCHA v3, `yandex` SmartCaptcha) и соответствует тому провайдеру, который подключён на фронтенде конкретного заказчика.

Клиент передаёт токен капчи в HTTP-заголовке `X-Captcha-Token`. Если токен отсутствует, невалиден по формату/длине или провайдер отклоняет проверку, `gateway` отклоняет запрос. Если внешний провайдер недоступен, отвечает `5xx` или не укладывается в короткий таймаут (`3 с` по умолчанию), `gateway` переходит в режим `fail-open` (пропускает лид и фиксирует событие в логах), чтобы сбой внешнего сервиса не останавливал приём заявок.

Для ручной проверки и в качестве примера интеграции в `apps/frontend` добавляются три отдельные демо-страницы (Google reCAPTCHA v3, Yandex SmartCaptcha и режим без капчи) поверх единого компонента формы.

## Goals

* Защитить `POST /api/v1/leads` от автоматизированного спама с возможностью переключения провайдера (`none`, `google`, `yandex`) только через переменные окружения.
* Сохранить обратную совместимость для существующих деплоев, локальной разработки, `apps/e2e` и режима «Каскад» (пересылка лида с одного инстанса `gateway` на вход следующего `gateway` по цепочке, где на последующих узлах капча отключена) за счёт значения по умолчанию `none`, сохраняющего текущее поведение.
* Выполнять fail-fast проверку конфигурации на старте `gateway`, чтобы опечатка в имени провайдера или отсутствие секретного ключа не приводили к тихому отключению защиты в рантайме.
* Предотвратить потерю лидов и деградацию `gateway` при сбоях внешнего провайдера за счёт короткого таймаута (`3 с` по умолчанию), Circuit Breaker и политики `fail-open` с обязательным структурированным `warn`-логированием.
* Предоставить в `apps/frontend` примеры интеграции (3 демо-страницы: Google, Yandex, выкл) без дублирования логики формы.

## Non-Goals

* Multi-tenant выбор провайдера на лету в рамках одного инстанса `gateway` и любой выбор провайдера со стороны клиента.
* Защита других эндпоинтов (`/health`, внутренние маршруты `apps/router` — сервиса доставки лидов по каналам).
* Поддержка Google reCAPTCHA v2, проверка поля `action` в reCAPTCHA v3, а также реализация других провайдеров (Turnstile, hCaptcha) в рамках первой итерации.
* Внедрение систем метрик (Prometheus/OpenTelemetry) и аналитики конверсии.
* Включение и настройка кросс-доменного CORS в `gateway` (текущая архитектура предполагает same-origin проксирование через nginx/Vite; требование `Access-Control-Allow-Headers: X-Captcha-Token` для кросс-доменных клиентов фиксируется в документации).

## Technical Plan

### 1. Архитектура и поток данных

Проверка капчи встраивается в `apps/gateway` как отдельный `CaptchaModule`, подключаемый к `BroadcastLeadsController#post` через `@UseGuards(CaptchaGuard)`. Глобальный `ThrottlerGuard` (зарегистрированный через `APP_GUARD` в `AppModule`) выполняется раньше контроллерного `CaptchaGuard`, поэтому флуд отсекается до исходящих HTTP-запросов к провайдеру капчи.

```mermaid
flowchart TD
    A["POST /api/v1/leads + X-Captcha-Token"] --> B["ThrottlerGuard (глобальный)"]
    B -->|"429 Too Many Requests"| R1["Отклонён"]
    B -->|"OK"| C["CaptchaGuard"]
    C -->|"provider == none"| OK["BroadcastLeadUseCase"]
    C -->|"Заголовок пустой / отсутствует"| R2["400 Bad Request + warn log"]
    C -->|"Есть токен"| D["ResilientCaptchaService (Circuit Breaker)"]
    D -->|"Circuit OPEN"| FO["Fail-Open (0 ms) + warn log"] --> OK
    D -->|"Circuit CLOSED / HALF-OPEN"| E["CaptchaVerifier (Google / Yandex) via fetch + AbortSignal.timeout"]
    E -->|"Pass"| OK
    E -->|"Reject / low score"| R3["403 Forbidden + warn log"]
    E -->|"Timeout / Network / 5xx"| FO2["Обновить CB -> Fail-Open + warn log"] --> OK
```

### 2. Конфигурация `apps/gateway` (`captcha.config.ts`)

Используется принятый в проекте паттерн `registerAs(...)` + `zod` (`z.discriminatedUnion` по полю `CAPTCHA_PROVIDER`). Валидация выполняется при старте приложения (fail-fast).

| Env-переменная | Обязательность | По умолчанию | Описание |
| :--- | :--- | :--- | :--- |
| `CAPTCHA_PROVIDER` | Нет | `none` | Активный провайдер: `none` \| `google` \| `yandex` |
| `CAPTCHA_SECRET_KEY` | Да, если `provider != none` | — | Секретный ключ провайдера (непустая строка) |
| `CAPTCHA_TIMEOUT_MS` | Нет | `3000` | Таймаут HTTP-запроса к провайдеру в мс (целое, `500..15000`) |
| `CAPTCHA_GOOGLE_MIN_SCORE` | Нет (только `google`) | `0.5` | Минимальный порог `score` reCAPTCHA v3 (`0.0..1.0`) |
| `CAPTCHA_VERIFY_URL` | Нет | URL провайдера | Переопределение endpoint проверки (`z.url()`; при `NODE_ENV=production` требуется схема `https:`) |

### 3. Слои `CaptchaModule` в `apps/gateway`

1. **HTTP-слой (`CaptchaGuard`):**
   * Проверяет активный режим: если `provider === 'none'`, сразу возвращает `true` (без требования заголовка и без вызова `ResilientCaptchaService`).
   * Читает заголовок `x-captcha-token` (регистронезависимо, обрезает пробелы) и валидирует формат/длину (непустая строка печатного ASCII, `<= 4096` байт). При отсутствии, пустом значении или нарушении формата пишет `logger.warn` (`reason: 'missing_token' | 'invalid_token_format'`) и выбрасывает `BadRequestException` (`400`) до обращения к провайдеру.
   * Передаёт `(token, request.ip)` в `ResilientCaptchaService`. (`request.ip` уже корректен благодаря `APP_TRUST_PROXY_HOPS` в `main.ts`).
   * При отказе провайдера пишет `logger.warn` (`provider`, `reason`, `score` для Google, `errorCodes`, `durationMs` — без секрета и токена) и выбрасывает `ForbiddenException` (`403`) с обобщённым сообщением без раскрытия `score`/`errorCodes` клиенту.
   * В Swagger (`BroadcastLeadsController`) добавляются `@ApiHeader({ name: 'X-Captcha-Token', required: false })` и декораторы ответов `400`/`403`.
2. **Слой отказоустойчивости (`ResilientCaptchaService`):**
   * Хранит простой 2-состоятельный in-memory Circuit Breaker на инстанс `gateway`: счётчик подряд ошибок `failures` и метка времени `openUntil` (константы в коде: порог `5` ошибок, cooldown `30_000` мс).
   * Пока `Date.now() < openUntil`, пропускает запрос без обращения к провайдеру (`fail-open`) с `logger.warn` (`event: 'captcha_fail_open'`, `reason: 'circuit_open'`).
   * Когда `Date.now() >= openUntil`, вызывает активный `CaptchaVerifier` с `AbortSignal.timeout(timeoutMs)` (без ретраев).
   * Разделение исходов:
     * Ответ провайдера `200` с `pass` -> сбрасывает `failures = 0`, `openUntil = 0`.
     * Ответ провайдера `200` с отказом (`success: false`, `score < minScore`, `status !== 'ok'`) -> сбрасывает `failures = 0`, возвращает `reject` (`403`).
     * Клиентский `400`/`413` от провайдера -> не засчитывается в `failures`, возвращает `reject` (`403`).
     * Сетевая ошибка, `TimeoutError`, HTTP `5xx` или невалидный JSON -> увеличивает `failures` (при `failures >= 5` выставляет `openUntil = Date.now() + 30_000` и пишет `event: 'captcha_circuit_opened'`), пишет `logger.warn` (`event: 'captcha_fail_open'`, `provider`, `reason`, `durationMs`), возвращает `fail_open`.
     * HTTP `401`/`403` от провайдера -> логируется как `logger.error` (`event: 'captcha_fail_open'`, признак неверного конфига/ключа), увеличивает `failures` и уходит в `fail_open`, чтобы ошибка конфигурации не останавливала приём лидов.
3. **Слой адаптеров (`CaptchaVerifier`):**
   * Единый интерфейс `verify(token: string, clientIp: string | undefined, signal: AbortSignal): Promise<CaptchaVerifyResult>`. В режиме `none` провайдер `CAPTCHA_VERIFIER` равен `null`.
   * `GoogleRecaptchaV3Verifier` — `POST` (`application/x-www-form-urlencoded`) на `https://www.google.com/recaptcha/api/siteverify` (или `CAPTCHA_VERIFY_URL`) с `secret`, `response` и опциональным `remoteip` (исключается из `URLSearchParams`, если `clientIp === undefined`). Проверяет `success === true && typeof score === 'number' && score >= minScore`. В документации фиксируется требование включать domain verification в консоли Google reCAPTCHA.
   * `YandexSmartCaptchaVerifier` — `POST` (`application/x-www-form-urlencoded`) на `https://smartcaptcha.yandexcloud.net/validate` (или `CAPTCHA_VERIFY_URL`) с `secret`, `token` и `ip` (исключается, если `clientIp === undefined`). Проверяет `status === 'ok'`.
   * Используется встроенный в Node 26 `fetch` без добавления сторонних HTTP-библиотек.

### 4. Демо-страницы в `apps/frontend`

* `apps/frontend/src/api.ts`: сигнатура `sendLead(lead, id, captchaToken?)` дополняется опциональным `captchaToken?: string`, который при наличии добавляется в заголовок `X-Captcha-Token`.
* Выделяется единый переиспользуемый компонент `LeadForm` (выносится из `App.tsx`), принимающий `getToken?: () => Promise<string | null>` и слот `children` для рендера виджета капчи. Если `getToken()` возвращает `null` (например, виджет не пройден или ключ не задан), форма всё равно отправляет запрос без заголовка `X-Captcha-Token`, чтобы можно было вручную проверить ответ `400 Bad Request` от `gateway`.
* В `App.tsx` добавляется переключение страниц по `window.location.pathname` через обычные ссылки `<a href="/none">`, `<a href="/google">`, `<a href="/yandex">` (без `react-router` и без ручного `pushState`; полная перезагрузка страницы автоматически очищает глобальные скрипты `window.grecaptcha` / `window.smartCaptcha`, а существующий `try_files $uri /index.html` в `nginx.conf` поддерживает эти пути):
  * `/none` (и `/` по умолчанию) — форма без капчи (`CAPTCHA_PROVIDER=none`).
  * `/google` — динамическая загрузка скрипта Google reCAPTCHA v3 с `VITE_GOOGLE_CAPTCHA_SITE_KEY` и вызовом `grecaptcha.execute` при отправке.
  * `/yandex` — динамическая загрузка скрипта Yandex SmartCaptcha с `VITE_YANDEX_CAPTCHA_SITE_KEY`, рендером виджета и передачей полученного токена.
* Каждая демо-страница отображает подсказку, какой `CAPTCHA_PROVIDER` ожидается на `gateway`, и предупреждение, если соответствующий `VITE_*` ключ не задан.

### 5. Совместимость, CORS и тестирование

* **Обратная совместимость:** Дефолт `CAPTCHA_PROVIDER=none` сохраняет работу существующих unit/e2e-тестов, локального запуска и режима «Каскад».
* **CORS:** `gateway` работает за same-origin прокси (Vite / nginx), где `X-Captcha-Token` проходит прозрачно. Для внешних кросс-доменных фронтендов заказчика в документации фиксируется требование разрешить `X-Captcha-Token` в `Access-Control-Allow-Headers` на уровне прокси/CORS.
* **Тестирование:** Unit-тесты для `captcha.config.ts`, `GoogleRecaptchaV3Verifier`, `YandexSmartCaptchaVerifier`, `ResilientCaptchaService` (включая переходы Circuit Breaker и `fail-open`), `CaptchaGuard`, а также e2e-сценарии в `apps/e2e` с локальным HTTP-моком через `CAPTCHA_VERIFY_URL`.

## Alternatives Considered

### 1. Ограничиться `@nestjs/throttler` + honeypot-полем без капчи

* **Механизм:** Использовать уже подключённый в `apps/gateway` rate-limiter и скрытое поле-ловушку в форме без внешних HTTP-вызовов.
* **Почему отклонено:** Отклонено автором: не закрывает требование защиты капчей для заказчиков, которым нужна проверка через Google reCAPTCHA v3 или Yandex SmartCaptcha. При этом `ThrottlerGuard` остаётся первым рубежом перед `CaptchaGuard`.

### 2. Передача токена капчи в теле JSON (`captchaToken`) вместо HTTP-заголовка `X-Captcha-Token`

* **Механизм:** Добавить опциональное поле `captchaToken` в `LeadRequestDto` и проверять его в контроллере или пайпе валидации.
* **Почему отклонено:** Отклонено автором: смешивает транспортную защиту с доменным DTO лида и мешает изолировать проверку в `CaptchaGuard` до бизнес-логики. Выбранный заголовок `X-Captcha-Token` не смешивает транспортные данные с доменным DTO лида (компромисс — необходимость разрешать заголовок в CORS при кросс-доменных запросах).

### 3. Фиксированный таймаут 15 секунд без Circuit Breaker

* **Механизм:** Ждать ответа провайдера до 15 секунд на каждый запрос, прежде чем срабатывает `fail-open`.
* **Почему отклонено:** Отклонено автором: при реальной деградации провайдера или флуде мусорными токенами 15-секундное ожидание приводит к потере конверсии на форме, повторным отправкам и исчерпанию пула соединений `gateway`. Вместо этого выбран дефолт `3 с` (`3000 мс`, настраиваемый через `CAPTCHA_TIMEOUT_MS`) в связке с Circuit Breaker.

### 4. Одна страница в `apps/frontend` с переключением провайдера через `VITE_*` env

* **Механизм:** Оставить единственную форму в `App.tsx` и рендерить нужный виджет по `VITE_CAPTCHA_PROVIDER` без раздельных роутов.
* **Почему отклонено:** Отклонено автором: `apps/frontend` используется как демонстрация и пример интеграции для разных заказчиков, поэтому нужны три отдельные страницы (`/none`, `/google`, `/yandex`) для примера и ручной проверки. Дублирование устраняется вынесением общей формы в компонент `LeadForm`.

### 5. Реализация только одного провайдера на первом этапе

* **Механизм:** Внедрить только Google reCAPTCHA v3 (или только Yandex SmartCaptcha) + `none`, отложив второй провайдер до появления конкретного заказчика.
* **Почему отклонено:** Отклонено автором: оба провайдера (Google и Yandex) нужны сразу на первом этапе для развёртывания под разных заказчиков без доработок кода.

### 6. Выбор провайдера со стороны клиента (например, заголовком `X-Captcha-Provider`)

* **Механизм:** Разрешить фронтенду указывать, какой провайдер должен проверить токен на `gateway`.
* **Почему отклонено:** Отклонено по требованиям безопасности: злоумышленник сможет передать `none` и полностью обойти проверку. Выбор провайдера остаётся строго серверным через env инстанса `gateway`.

## Detailed Implementation

Единый перечень всех файлов, которые создаются или изменяются при реализации:

### `apps/gateway` — модуль капчи и интеграция с `BroadcastLeadsController`

1. **`apps/gateway/src/captcha-module/captcha.config.ts` (создать)**
   * *Что:* Конфигурация через `registerAs('CAPTCHA_CONFIG', ...)` с `zod`-валидацией (`z.discriminatedUnion('CAPTCHA_PROVIDER', [noneSchema, googleSchema, yandexSchema])`), предварительно нормализуя пустые строки в `undefined` (для `CAPTCHA_PROVIDER`, `CAPTCHA_VERIFY_URL`, `CAPTCHA_TIMEOUT_MS`, `CAPTCHA_GOOGLE_MIN_SCORE`, с дефолтом `'none'` для провайдера) до `.parse(...)` и используя `z.coerce.number()` для числовых полей. Поля: `provider` (`none` по умолчанию), `secretKey` (обязателен для `google`/`yandex`), `timeoutMs` (дефолт `3000`, `500..15000`), `googleMinScore` (дефолт `0.5`, `0..1`, только для `google`), `verifyUrl` (опциональный `z.url()`, `https:` в `production`).
   * *Зачем:* Fail-fast проверка переменных окружения на старте `gateway` и единый типизированный конфиг для DI без прямого чтения `process.env` в адаптерах.
2. **`apps/gateway/src/captcha-module/captcha-verifier.interface.ts` (создать)**
   * *Что:* Константа `CAPTCHA_TOKEN_HEADER = 'x-captcha-token'`, тип `CaptchaVerifyResult` (`pass` | `reject` с `reason`, `score?`, `errorCodes?` | `provider_error` с `reason`, `httpStatus?`), интерфейс `CaptchaVerifier` и DI-токен `CAPTCHA_VERIFIER`.
   * *Зачем:* Отделить HTTP-слой и логику отказоустойчивости от конкретных провайдеров.
3. **`apps/gateway/src/captcha-module/verifiers/post-form-json.ts` (создать)**
   * *Что:* Общий хелпер `postFormJson(url, params, signal)` поверх встроенного `fetch` (`POST`, `application/x-www-form-urlencoded`): преобразует HTTP `400`/`413` в `reject`, а прочие non-200 статусы (включая `5xx`, `401`/`403`, `429`, `404`), сетевые ошибки, `TimeoutError` и невалидный JSON — в `provider_error`.
   * *Зачем:* Убрать дублирование HTTP-запроса и маппинга ошибок между верификаторами Google и Yandex.
4. **`apps/gateway/src/captcha-module/verifiers/google-recaptcha-v3.verifier.ts` (создать)**
   * *Что:* Реализация `CaptchaVerifier` для Google reCAPTCHA v3 через `postFormJson` (`remoteip` исключается при `clientIp === undefined`) с проверкой `success === true && typeof score === 'number' && score >= minScore`.
   * *Зачем:* Серверная проверка токенов Google reCAPTCHA v3 без сторонних HTTP-зависимостей.
5. **`apps/gateway/src/captcha-module/verifiers/yandex-smartcaptcha.verifier.ts` (создать)**
   * *Что:* Реализация `CaptchaVerifier` для Yandex SmartCaptcha через `postFormJson` (`ip` исключается при `clientIp === undefined`) с проверкой `status === 'ok'`.
   * *Зачем:* Серверная проверка токенов Yandex SmartCaptcha с передачей клиентского IP из `request.ip`.
5. **`apps/gateway/src/captcha-module/resilient-captcha.service.ts` (создать)**
   * *Что:* Сервис-обёртка над `CaptchaVerifier | null` с in-memory Circuit Breaker с двумя состояниями (`failures` + `openUntil`, константы `5` ошибок / `30_000` мс) и `AbortSignal.timeout(timeoutMs)` без ретраев. Метод `verify(token, clientIp): Promise<{ allowed: boolean }>` сам пишет структурированные `logger.warn`/`logger.error` на `reject` (`provider`, `reason`, `score`, `errorCodes`, `durationMs`) и `fail_open` (`event: 'captcha_fail_open' | 'captcha_circuit_opened'`) без токена и секрета.
   * *Зачем:* Изолировать политику таймаутов, Circuit Breaker, `fail-open` и логирования в одном месте с минимальным контрактом для `CaptchaGuard`.
6. **`apps/gateway/src/captcha-module/captcha.guard.ts` (создать)**
   * *Что:* NestJS `CanActivate` guard. При `provider === 'none'` возвращает `true`. Иначе валидирует `x-captcha-token` (непустой печатный ASCII, `<= 4096` байт -> `logger.warn` + `BadRequestException` `400`), вызывает `ResilientCaptchaService.verify(token, request.ip)` и при `!allowed` выбрасывает `ForbiddenException` (`403`) с обобщённым сообщением.
   * *Зачем:* Встраивание проверки на уровне HTTP-маршрута после глобального `ThrottlerGuard`.
7. **`apps/gateway/src/captcha-module/captcha.module.ts` (создать)**
   * *Что:* NestJS-модуль, подключающий `ConfigModule.forFeature(captchaConfig)`, фабрику `CAPTCHA_VERIFIER` (`null` для `none`, иначе `Google`/`Yandex`), `ResilientCaptchaService` и `CaptchaGuard`.
   * *Зачем:* Инкапсуляция сборки зависимостей капчи.
8. **`apps/gateway/src/common/presentation/http/swagger-error-response.decorator.ts` (изменить)**
   * *Что:* Добавить декоратор `ApiCaptchaFailedErrorResponse()` (ответ `403 Forbidden` в формате `ErrorHttpResponseDto`).
   * *Зачем:* Актуальная OpenAPI/Swagger-документация эндпоинта приёма лидов.
9. **`apps/gateway/src/leads-module/leads.module.ts` (изменить)**
   * *Что:* Импортировать `CaptchaModule`.
   * *Зачем:* Сделать `CaptchaGuard` доступным для `BroadcastLeadsController`.
10. **`apps/gateway/src/leads-module/presentation/http/broadcast-leads.controller.ts` (изменить)**
    * *Что:* Добавить декораторы `@UseGuards(CaptchaGuard)`, `@ApiHeader({ name: 'X-Captcha-Token', required: false, description: '...' })` и `@ApiCaptchaFailedErrorResponse()` на метод `post`.
    * *Зачем:* Подключить проверку капчи исключительно к `POST /api/v1/leads`, не затрагивая `/health`.

### `apps/frontend` — единый компонент формы и 3 демо-страницы

11. **`apps/frontend/src/api.ts` (изменить)**
    * *Что:* Добавить опциональный параметр `captchaToken?: string` в `sendLead(lead, id, captchaToken?)`; при наличии непустого токена добавлять заголовок `X-Captcha-Token`.
    * *Зачем:* Передача токена капчи в `gateway` по согласованному контракту.
12. **`apps/frontend/src/components/LeadForm.tsx` (создать)**
    * *Что:* Вынести существующую форму лида из `App.tsx` в переиспользуемый компонент с пропсами `title`, `expectedProvider`, `getToken?: () => Promise<string | null>`, `onSubmitted?: () => void` (для сброса виджета капчи после отправки) и `children?` (слот для виджета капчи).
    * *Зачем:* Исключить дублирование логики формы и дедупликации `leadId` между тремя демо-страницами.
13. **`apps/frontend/src/pages/NoneCaptchaPage.tsx` (создать)**
    * *Что:* Тонкая обёртка над `LeadForm` без капчи с подсказкой `CAPTCHA_PROVIDER=none`.
    * *Зачем:* Демонстрация и ручная проверка режима без капчи.
14. **`apps/frontend/src/pages/GoogleCaptchaPage.tsx` (создать)**
    * *Что:* Тонкая обёртка над `LeadForm`, динамически загружающая скрипт Google reCAPTCHA v3 по `import.meta.env.VITE_GOOGLE_CAPTCHA_SITE_KEY`, вызывающая `grecaptcha.ready(...)` + `grecaptcha.execute(siteKey, { action: 'submit' })` в `getToken`, и выводящая предупреждение при отсутствии ключа и подсказку `CAPTCHA_PROVIDER=google`.
    * *Зачем:* Демонстрация и пример интеграции Google reCAPTCHA v3.
15. **`apps/frontend/src/pages/YandexCaptchaPage.tsx` (создать)**
    * *Что:* Тонкая обёртка над `LeadForm`, динамически загружающая скрипт Yandex SmartCaptcha (`smartCaptcha.render`) по `import.meta.env.VITE_YANDEX_CAPTCHA_SITE_KEY`, передающая полученный токен через `getToken` и сбрасывающая виджет (`smartCaptcha.reset`) после отправки формы, с предупреждением при отсутствии ключа и подсказкой `CAPTCHA_PROVIDER=yandex`.
    * *Зачем:* Демонстрация и пример интеграции Yandex SmartCaptcha.
16. **`apps/frontend/src/App.tsx` (изменить)**
    * *Что:* Добавить переключение между `/none` (и `/`), `/google` и `/yandex` по `window.location.pathname` через обычные ссылки `<a href="...">` без `react-router` и без ручного `pushState`.
    * *Зачем:* Переключение между тремя демо-страницами с полной очисткой глобальных скриптов капчи при переходе.
17. **`apps/frontend/src/index.css` (изменить)**
    * *Что:* Добавить минимальные стили для навигации между демо-страницами и блока подсказки активного провайдера.
    * *Зачем:* Читаемость демо-интерфейса.

### Тесты, окружение и документация

18. **`apps/gateway/src/captcha-module/__tests__/captcha.config.spec.ts` (создать)**
    * *Что:* Unit-тесты валидации env (дефолт `none`, обязательность `CAPTCHA_SECRET_KEY` для `google`/`yandex`, границы `score` и `timeoutMs`, валидация `CAPTCHA_VERIFY_URL`, невалидный провайдер).
    * *Зачем:* Проверка fail-fast валидации конфигурации.
19. **`apps/gateway/src/captcha-module/__tests__/verifiers.spec.ts` (создать)**
    * *Что:* Unit-тесты `GoogleRecaptchaV3Verifier` и `YandexSmartCaptchaVerifier` с моком `fetch` (успех, отказ, низкий score, `400`/`413` -> `reject`, `5xx`/`401`/`403`/`429`/таймаут/невалидный JSON -> `provider_error`, пропуск `remoteip`/`ip` при `clientIp === undefined`).
    * *Зачем:* Проверка корректного разбора ответов обоих провайдеров.
20. **`apps/gateway/src/captcha-module/__tests__/resilient-captcha.service.spec.ts` (создать)**
    * *Что:* Unit-тесты `ResilientCaptchaService` и `CaptchaGuard` (`none` bypass, `400` без заголовка и при невалидном формате/длине, `403` при отказе, `fail-open` при таймауте/`5xx`, переходы Circuit Breaker при достижении порога `failures` и сброс после истечения `openUntil`, проверка `logger.warn`/`logger.error`).
    * *Зачем:* Проверка отказоустойчивости и контракта HTTP-ошибок.
21. **`apps/e2e/src/support/environment.ts`, `apps/e2e/src/suites/captcha.suite.ts` и `apps/e2e/src/leads.e2e-spec.ts` (изменить / создать)**
    * *Что:* Экспортировать `startGateway` в `environment.ts` и добавить e2e-сценарии `captcha.suite.ts`, поднимающие отдельный изолированный инстанс `gateway` с активным `CAPTCHA_PROVIDER` (`google`/`yandex`) и локальным HTTP-моком в `CAPTCHA_VERIFY_URL` (`400`, `403`, `201` при успехе и `201` при `fail-open`). Остальные сьюты продолжают использовать базовый инстанс с `CAPTCHA_PROVIDER=none`.
    * *Зачем:* Сквозная проверка работы `ThrottlerGuard` + `CaptchaGuard` + `BroadcastLeadsController` без дублирования bootstrap-кода.
22. **`apps/gateway/.env.example`, `.env.example`, `apps/frontend/.env.example`, `docker-compose.yml`, `Dockerfile`, `README.md` (изменить / создать)**
    * *Что:* Добавить `CAPTCHA_*` переменные в `apps/gateway/.env.example`; добавить `VITE_GOOGLE_CAPTCHA_SITE_KEY` / `VITE_YANDEX_CAPTCHA_SITE_KEY` в корневой `.env.example` (для `docker-compose.yml` `build.args`) и `apps/frontend/.env.example` (для локального `vite dev`); в `Dockerfile` объявить `ARG VITE_*` перед отдельным `RUN pnpm --filter @leads-router/frontend build` (чтобы не инвалидировать кэш сборки `gateway`/`router`); задокументировать в `README.md` настройку провайдеров, демо-страницы, domain verification в Google reCAPTCHA и требование `Access-Control-Allow-Headers: X-Captcha-Token` для кросс-доменных клиентов.
    * *Зачем:* Воспроизводимость локального и Docker-запуска для заказчиков.
