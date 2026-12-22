# Telegram delivery on REG.RU

The public site sends the form to `/api/inquiry.php`. The production package is
prepared with:

```sh
npm run build:reg-ru
```

Upload the contents of `deploy-reg-ru` to the website document root.

Create `telegram-config.php` one level above that document root using
`telegram-config.example.php` as the template. The real bot token must never be
placed in the website directory or committed to Git.

Use PHP 8.1+ with cURL. Deploy the form, its assets, and both PHP files together.
PHP needs to write beside the private config, outside the document root.
The guard uses a locked .bpla-inquiries.json file containing keyed digests and
timestamps. It drops entries older than a week on the next write. Do not
trust client-supplied forwarding headers as the visitor IP.

Run `php tests/inquiry-guard.php` to test without sending a Telegram message.
GET /api/inquiry.php?challenge=1 must return a fresh ticket. A POST without
one must return 403. For optional invisible Yandex SmartCaptcha configure
both captcha_sitekey and captcha_secret in the private file (or set
SMARTCAPTCHA_SITEKEY and SMARTCAPTCHA_SECRET). Leave both empty to disable.
Check delivery to the intended Telegram chat with an agreed test submission.
