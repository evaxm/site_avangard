<?php

declare(strict_types=1);

const FACILITIES = [
    'plant' => 'Промышленное предприятие',
    'fuel' => 'Нефтегазовый объект или резервуары',
    'power' => 'Энергетический объект',
    'transport' => 'Транспортный объект',
    'warehouse' => 'Склад или логистический комплекс',
    'communications' => 'Объект связи',
    'other' => 'Другой объект',
];

function text_length(string $value): int
{
    return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : (int) preg_match_all('/./us', $value);
}

function inquiry_field(mixed $value): string
{
    return is_string($value) ? trim($value) : '';
}

function clean_label(string $value, int $max): bool
{
    return $value !== '' && text_length($value) <= $max
        && preg_match('/\p{L}/u', $value) === 1
        && preg_match('~[\p{C}\p{Zl}\p{Zp}<>@]|://|www\.|[\p{L}\d-]+\.(?:ru|рф|com|net|org|me|io|biz|info|xyz|online|site|pro|click|top|su|cc|link)\b|(.)\1{6,}~iu', $value) === 0;
}

function issue_ticket(string $secret, string $ip, int $now): string
{
    $stamp = $now . '.' . bin2hex(random_bytes(16));
    return $stamp . '.' . hash_hmac('sha256', "form:$ip:$stamp", $secret);
}

function valid_ticket(string $ticket, string $secret, string $ip, int $now): bool
{
    if (!preg_match('/^(\d{10})\.([a-f0-9]{32})\.([a-f0-9]{64})$/D', $ticket, $parts)) {
        return false;
    }
    $age = $now - (int) $parts[1];
    $expected = hash_hmac('sha256', "form:$ip:$parts[1].$parts[2]", $secret);
    return $age >= 0 && $age <= 600 && hash_equals($expected, $parts[3]);
}

function captcha_passes(string $secret, string $token): bool
{
    if ($token === '' || strlen($token) > 8192 || !function_exists('curl_init')) {
        return false;
    }
    $curl = curl_init('https://smartcaptcha.cloud.yandex.ru/validate');
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query(['secret' => $secret, 'token' => $token]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT => 6,
    ]);
    $response = curl_exec($curl);
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);
    $result = is_string($response) ? json_decode($response, true) : null;
    return $status === 200 && ($result['status'] ?? '') === 'ok'
        && in_array($result['host'] ?? '', ['bpla-zok.ru', 'www.bpla-zok.ru'], true);
}

// Take a short lock only while reserving or completing a delivery, never during HTTP.
function update_inquiries(string $path, int $now, callable $change): string
{
    $lock = fopen($path . '.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) {
        throw new RuntimeException('Cannot lock inquiry state');
    }
    try {
        $rows = is_file($path) ? json_decode(file_get_contents($path), true, 32, JSON_THROW_ON_ERROR) : [];
        foreach ($rows as $key => $row) {
            if ($row['at'] < $now - ($row['sent'] ? 7 * 86400 : 90)) {
                unset($rows[$key]);
            }
        }
        $result = $change($rows);
        $tmp = $path . '.tmp';
        if (file_put_contents($tmp, json_encode($rows, JSON_THROW_ON_ERROR)) === false
            || !chmod($tmp, 0600) || !rename($tmp, $path)) {
            throw new RuntimeException('Cannot save inquiry state');
        }
        return $result;
    } finally {
        fclose($lock);
    }
}

function reserve_inquiry(string $path, string $key, array $entry): string
{
    return update_inquiries($path, $entry['at'], function (&$rows) use ($key, $entry) {
        $count = 0;
        $flag = false;
        foreach ($rows as $row) {
            if ($row['email'] === $entry['email'] && $row['phone'] !== $entry['phone'] && $row['sent']) {
                $flag = true;
            }
            if ($row['at'] < $entry['at'] - 600) continue;
            if ($row['digest'] === $entry['digest']) {
                return $row['sent'] ? 'duplicate' : 'pending';
            }
            if ($row['ip'] === $entry['ip']) $count++;
        }
        if (isset($rows[$key])) return 'replayed';
        if ($count >= 3) return 'limited';
        $rows[$key] = $entry;
        return $flag ? 'flag' : 'send';
    });
}

function finish_inquiry(string $path, string $key, bool $sent): void
{
    update_inquiries($path, time(), function (&$rows) use ($key, $sent) {
        if ($sent && isset($rows[$key])) {
            $rows[$key]['sent'] = true;
        } else {
            unset($rows[$key]);
        }
        return 'done';
    });
}
