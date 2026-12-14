# Оплата ЮMoney

В проекте две независимые схемы подтверждения платежа. Достаточно одной.

1. **OAuth-токен + история операций** — сервер сам опрашивает ЮMoney. Работает на локальном `.exe` и не требует публичного адреса.
2. **Webhook (HTTP-уведомление)** — ЮMoney сам присылает уведомление на публичный HTTPS-адрес. Нужен `baseUrl`.

Пока не настроены кошелёк и хотя бы один способ подтверждения, включается **демо-режим**: заказ создаётся, но кнопка «Подтвердить демо-оплату» просто выдаёт набор. Реальные деньги не списываются.

## Где настроить

Приложение → **Настройки → Разработчик**:

1. Привяжи владельца и Google Authenticator.
2. Подтверди TOTP-код.
3. В блоке «ЮMoney» заполни:
   - **Кошелёк (receiver)** — номер кошелька, только цифры;
   - **Публичный адрес сервера** — `https://game.example.com` (для webhook и successURL), можно оставить пустым при OAuth;
   - **Секрет уведомлений** — из настроек HTTP-уведомлений ЮMoney;
   - **OAuth-токен** — токен с правом `operation-history`.

После сохранения `paymentDemo` выключается, если задан кошелёк и есть токен **или** пара «секрет + baseUrl».

## Как проходит оплата

1. Игрок нажимает «Купить».
2. Сервер создаёт заказ `IG-…`, сумму и `label = id заказа`.
3. Сервер отдаёт ссылку Quickpay:
   `https://yoomoney.ru/quickpay/confirm.xml?receiver=…&sum=199.00&label=IG-…&successURL=…`
4. Клиент открывает ссылку в браузере (в Electron — во внешнем браузере).
5. Подтверждение:
   - **OAuth**: клиент опрашивает `/api/orders/:id`, сервер вызывает `operation-history` с фильтром по `label`, проверяет `status=success`, сумму и валюту;
   - **Webhook**: ЮMoney отправляет POST на `/api/yoomoney/notify`, сервер проверяет `sha1_hash`, сумму, валюту, `receiver` и `label`.
6. Заказ становится `paid`, набор добавляется аккаунту. Повторные уведомления идемпотентны.

## OAuth-токен

Токен выпускается в ЮMoney для приложения с правом **operation-history**. Общий порядок:

1. Зарегистрируй приложение в ЮMoney (OAuth).
2. Получи `code` на `https://yoomoney.ru/oauth/authorize?client_id=…&response_type=code&redirect_uri=…&scope=operation-history`.
3. Обменяй `code` на токен через `https://yoomoney.ru/oauth/token`.
4. Вставь токен в настройках приложения или задай `YOOMONEY_TOKEN`.

Права нужны только на чтение истории операций. Не выдавай токену права на переводы.

Проверка: кнопка «Проверить OAuth-токен» вызывает `operation-history` и показывает число операций.

## Webhook

1. Разверни сервер на публичном HTTPS-адресе.
2. Укажи `baseUrl` (например, `https://game.example.com`).
3. В настройках HTTP-уведомлений ЮMoney укажи URL:
   `https://game.example.com/api/yoomoney/notify`
4. Придумай секрет уведомлений и вставь его в приложение.
5. ЮMoney будет присылать `application/x-www-form-urlencoded` с полями:
   `notification_type, operation_id, amount, currency, datetime, sender, codepro, label, sha1_hash`.
6. Подпись:
   `SHA1(notification_type&operation_id&amount&currency&datetime&sender&codepro&notification_secret&label)`.

Сервер отвечает `200 OK` только после успешной проверки. Неверная подпись — `403`, неверная сумма — `400`.

## Переменные окружения

| Переменная | Назначение |
|---|---|
| `YOOMONEY_RECEIVER` | кошелёк получателя |
| `YOOMONEY_NOTIFICATION_SECRET` | секрет HTTP-уведомлений |
| `YOOMONEY_TOKEN` | OAuth-токен с `operation-history` |
| `IG_BASE_URL` | публичный адрес сервера |
| `IG_BEHIND_PROXY=1` | включает `Secure` cookie за reverse proxy |

Переменные имеют приоритет над `data/config.json`. В интерфейсе поля, заданные через env, блокируются.

## Демо-режим

- Включается, если нет кошелька или нет способа подтверждения.
- В магазине показывается плашка «Демо-режим оплаты».
- Кнопка «Подтвердить демо-оплату» вызывает `/api/payments/mock/:id/pay`, сервер выдаёт набор.
- Эндпоинт отключён, как только оплата настроена (`403 not_demo`).
- Демо-заказы помечаются `demo: true` в истории.

## Тесты

```bash
npm test
```

Проверяются:

- SHA-1 подпись уведомления и отказ при изменении суммы;
- параметры Quickpay;
- создание заказа, выдача набора, запрет повторной покупки;
- настройки оплаты только владельцем с активной dev-сессией;
- успешное зачисление по webhook.

## Безопасность и эксплуатация

- Секреты хранятся в `data/config.json` в открытом виде; ограничь доступ к каталогу данных (права файловой системы, отдельный пользователь).
- Для публичного сервера используй HTTPS, reverse proxy и `IG_BEHIND_PROXY=1`.
- Не публикуй `data/` и не коммить `config.json`.
- Сервер проверяет сумму и валюту, не доверяет только `label`.
- Заказы хранятся в JSON; для больших объёмов замени `server/store.js` на БД.
- Возвраты и налоги автоматически не обрабатываются — делай вручную в ЮMoney.
- Никогда не принимай демо-оплату за реальную: проверяй `paymentConfigured` и статус заказа.

## Nginx (пример)

```nginx
server {
  listen 443 ssl http2;
  server_name game.example.com;
  ssl_certificate     /etc/letsencrypt/live/game.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/game.example.com/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:4173;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Real-IP $remote_addr;
  }
}
```

Запуск:

```bash
IG_EDITION=yoomoney \
YOOMONEY_RECEIVER=4100... \
YOOMONEY_TOKEN=... \
IG_BASE_URL=https://game.example.com \
IG_BEHIND_PROXY=1 \
OWNER_EMAIL=you@gmail.com \
OWNER_TOTP_SECRET=... \
PORT=4173 node server/start.js
```
