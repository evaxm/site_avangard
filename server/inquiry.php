<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function telegram_send(string $url, string $chatId, string $message): array
{
    $payload = json_encode([
        'chat_id' => $chatId,
        'text' => $message,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    if ($payload === false || !function_exists('curl_init')) {
        return ['ok' => false, 'status' => 0, 'error' => 'PHP cURL is unavailable', 'result' => null];
    }

    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 20,
    ]);

    $response = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $error = curl_error($curl);
    curl_close($curl);

    $result = is_string($response) ? json_decode($response, true) : null;

    return [
        'ok' => $error === '' && $status === 200 && is_array($result) && ($result['ok'] ?? false),
        'status' => $status,
        'error' => $error,
        'result' => is_array($result) ? $result : null,
    ];
}

function persist_migrated_chat_id(string $configPath, array $config, string $chatId): bool
{
    if (!is_file($configPath) || !is_writable($configPath)) {
        return false;
    }

    $config['chat_id'] = $chatId;
    $contents = "<?php\n\nreturn " . var_export($config, true) . ";\n";
    $temporary = $configPath . '.tmp-' . bin2hex(random_bytes(6));

    if (file_put_contents($temporary, $contents, LOCK_EX) === false) {
        return false;
    }

    @chmod($temporary, fileperms($configPath) & 0777);
    if (!rename($temporary, $configPath)) {
        @unlink($temporary);
        return false;
    }

    return true;
}

require_once __DIR__ . '/inquiry-guard.php';

$configPath = getenv('TELEGRAM_CONFIG_FILE');
if (!$configPath) {
    $documentRoot = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), DIRECTORY_SEPARATOR);
    $configPath = dirname($documentRoot) . DIRECTORY_SEPARATOR . 'telegram-config.php';
}

$config = is_file($configPath) ? require $configPath : [];
if (!is_array($config)) {
    $config = [];
}
$botToken = (string) (getenv('TELEGRAM_BOT_TOKEN') ?: ($config['bot_token'] ?? ''));
$chatId = (string) (getenv('TELEGRAM_CHAT_ID') ?: ($config['chat_id'] ?? ''));

$ip = $_SERVER['REMOTE_ADDR'] ?? '';
$statePath = dirname($configPath) . '/.bpla-inquiries.json';
$guardKey = hash_hmac('sha256', 'inquiry-guard-v1', $botToken);
$sitekey = getenv('SMARTCAPTCHA_SITEKEY') ?: ($config['captcha_sitekey'] ?? '');
$captchaSecret = getenv('SMARTCAPTCHA_SECRET') ?: ($config['captcha_secret'] ?? '');
if ($botToken === '' || $ip === '' || ($sitekey === '') !== ($captchaSecret === '')) {
    respond(503, ['ok' => false, 'message' => 'Сервис временно недоступен']);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET' && isset($_GET['challenge'])) {
    respond(200, ['sitekey' => $sitekey, 'ticket' => issue_ticket($guardKey, $ip, time())]);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: GET, POST');
    respond(405, ['ok' => false]);
}
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 16384) respond(413, ['ok' => false]);

$host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '') {
    $originHost = strtolower((string) parse_url($origin, PHP_URL_HOST));
    $requestHost = preg_replace('/:\d+$/', '', $host);
    if ($originHost === '' || $originHost !== $requestHost) {
        respond(403, ['ok' => false]);
    }
}

$contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
if (str_contains($contentType, 'application/json')) {
    $raw = file_get_contents('php://input', false, null, 0, 16385);
    if ($raw !== false && strlen($raw) > 16384) respond(413, ['ok' => false]);
    $data = json_decode($raw === false ? '' : $raw, true);
} else {
    $data = $_POST;
}

if (!is_array($data)) {
    respond(400, ['ok' => false, 'message' => 'Некорректные данные']);
}

// Hidden field: real visitors leave it empty, simple spam bots often fill it.
if (isset($data['website']) && (!is_string($data['website']) || trim($data['website']) !== '')) {
    respond(200, ['ok' => true]);
}

$ticket = inquiry_field($data['ticket'] ?? '');
if (!valid_ticket($ticket, $guardKey, $ip, time())) {
    respond(403, ['ok' => false, 'message' => 'Обновите страницу и отправьте заявку ещё раз.']);
}
$name = inquiry_field($data['name'] ?? '');
$phone = inquiry_field($data['phone'] ?? '');
$email = inquiry_field($data['email'] ?? '');
$city = inquiry_field($data['city'] ?? '');
$facility = inquiry_field($data['facility'] ?? '');
$object = FACILITIES[$facility] ?? '';
if ($facility === 'other') {
    $object = inquiry_field($data['details'] ?? '');
    if (!clean_label($object, 100) || text_length($object) < 2) $object = '';
}
$phoneDigits = preg_replace('/\D+/', '', $phone) ?? '';
if (
    !clean_label($name, 100) || !clean_label($city, 120) || $object === '' ||
    !preg_match('/^\+?7[0-9 ()-]{10,20}$/D', $phone) || strlen($phoneDigits) !== 11 ||
    !filter_var($email, FILTER_VALIDATE_EMAIL) || text_length($email) > 160 ||
    ($data['consent'] ?? null) !== true
) {
    respond(422, ['ok' => false, 'message' => 'Проверьте контакты и тип объекта. Уберите ссылки из полей формы.']);
}

if ($botToken === '' || $chatId === '') {
    error_log('Telegram inquiry handler is not configured');
    respond(503, ['ok' => false, 'message' => 'Сервис временно недоступен']);
}

if (!preg_match('/^\d+:[A-Za-z0-9_-]+$/', $botToken)) {
    error_log('Telegram inquiry handler has an invalid bot token');
    respond(503, ['ok' => false, 'message' => 'Сервис временно недоступен']);
}

if ($captchaSecret !== '' && !captcha_passes($captchaSecret, inquiry_field($data['token'] ?? ''))) {
    respond(403, ['ok' => false, 'message' => 'Не удалось пройти проверку. Повторите попытку или позвоните нам.']);
}
$digest = static fn(string $value): string => hash_hmac('sha256', $value, $guardKey);
$key = $digest($ticket);
$entry = [
    'ip' => $digest($ip),
    'email' => $digest(strtolower($email)),
    'phone' => $digest($phoneDigits),
    'digest' => $digest(json_encode([$name, $phoneDigits, strtolower($email), $city, $object], JSON_THROW_ON_ERROR)),
    'at' => time(),
    'sent' => false,
];
try {
    $decision = reserve_inquiry($statePath, $key, $entry);
} catch (Throwable $error) {
    error_log('Inquiry guard storage unavailable');
    respond(503, ['ok' => false, 'message' => 'Повторите попытку позже или позвоните нам.']);
}
if ($decision === 'duplicate') respond(200, ['ok' => true]);
if ($decision === 'limited') {
    header('Retry-After: 600');
    respond(429, ['ok' => false, 'message' => 'Слишком много заявок. Повторите через 10 минут или позвоните нам.']);
}
if ($decision === 'pending' || $decision === 'replayed') {
    respond(409, ['ok' => false, 'message' => 'Заявка уже обрабатывается. Подождите минуту.']);
}
$message = implode("\n", [
    'Новая заявка с bpla-zok.ru',
    $decision === 'flag' ? 'Проверьте контакты: за неделю с этой почты уже указывали другой телефон.' : '',
    'Объект: ' . $object,
    'Имя: ' . $name,
    'Телефон: ' . $phone,
    'Почта: ' . $email,
    'Город: ' . $city,
    '',
    'Дата: ' . date('d.m.Y H:i'),
]);

$telegramUrl = 'https://api.telegram.org/bot' . $botToken . '/sendMessage';
if (!function_exists('curl_init')) {
    finish_inquiry($statePath, $key, false);
    error_log('Telegram inquiry handler requires PHP cURL');
    respond(503, ['ok' => false, 'message' => 'Сервис временно недоступен']);
}

$delivery = telegram_send($telegramUrl, $chatId, $message);

if (!$delivery['ok']) {
    $migratedChatId = (string) ($delivery['result']['parameters']['migrate_to_chat_id'] ?? '');

    if ($migratedChatId !== '' && preg_match('/^-?\d+$/', $migratedChatId)) {
        $retry = telegram_send($telegramUrl, $migratedChatId, $message);
        if ($retry['ok']) {
            finish_inquiry($statePath, $key, true);
            if (!persist_migrated_chat_id($configPath, is_array($config) ? $config : [], $migratedChatId)) {
                error_log('Telegram chat migration succeeded but the configuration could not be updated');
            }
            respond(200, ['ok' => true]);
        }
        $delivery = $retry;
    }

    finish_inquiry($statePath, $key, false);
    $description = (string) ($delivery['result']['description'] ?? $delivery['error'] ?? 'unknown error');
    $description = preg_replace('/[\r\n]+/', ' ', $description) ?? 'unknown error';
    error_log('Telegram inquiry delivery failed: HTTP ' . $delivery['status'] . ' ' . substr($description, 0, 200));
    respond(502, ['ok' => false, 'message' => 'Не удалось отправить заявку']);
}

finish_inquiry($statePath, $key, true);
respond(200, ['ok' => true]);
