<?php
declare(strict_types=1);
require __DIR__ . '/../server/inquiry-guard.php';

function check(bool $ok, string $name): void
{
    if (!$ok) throw new RuntimeException($name);
    echo "ok: $name\n";
}

$now = time();
$ip = '192.0.2.1';
$ticket = issue_ticket('test', $ip, $now);
check(valid_ticket($ticket, 'test', $ip, $now), 'signed ticket');
check(!valid_ticket($ticket, 'test', $ip, $now + 601), 'expired');
check(!valid_ticket($ticket, 'test', '192.0.2.2', $now), 'different IP');
check(!valid_ticket($ticket . 'x', 'test', $ip, $now), 'invalid ticket');
check(clean_label('г. Ханты-Мансийск', 120) && clean_label('Ростов-на-Дону', 120), 'cities');
check(!clean_label('t.me/contact', 120) && !clean_label('https://spam.example', 120), 'links');
check(!clean_label("Иван\nОбъект: реклама", 120) && !clean_label('1234', 120), 'invalid text');

$path = sys_get_temp_dir() . '/inquiries-' . bin2hex(random_bytes(12));
$entry = ['email'=>'a', 'phone'=>'b', 'ip'=>'c', 'at'=>$now, 'sent'=>false, 'digest'=>'x'];
try {
    check(reserve_inquiry($path, 'id1', $entry) === 'send', 'first');
    check(reserve_inquiry($path, 'id2', $entry) === 'pending', 'concurrent duplicate');
    finish_inquiry($path, 'id1', false);
    check(reserve_inquiry($path, 'id2', $entry) === 'send', 'retry after delivery failure');
    finish_inquiry($path, 'id2', true);
    check(reserve_inquiry($path, 'id3', $entry) === 'duplicate', 'already sent');
    $entry['digest'] = 'y';
    check(reserve_inquiry($path, 'id2', $entry) === 'replayed', 'ticket replay');
    $entry['phone'] = 'd';
    check(reserve_inquiry($path, 'id3', $entry) === 'flag', 'shared email');
    finish_inquiry($path, 'id3', true);
    $entry['digest'] = 'z';
    $entry['email'] = 'e';
    check(reserve_inquiry($path, 'id4', $entry) === 'send', 'third allowed');
    finish_inquiry($path, 'id4', true);
    $entry['digest'] = 'next';
    check(reserve_inquiry($path, 'id5', $entry) === 'limited', 'fourth limited');
    $entry['at'] += 4 * 86400;
    $entry['email'] = 'a';
    check(reserve_inquiry($path, 'id6', $entry) === 'flag', 'different phone after four days');
    $entry['at'] += 4 * 86400;
    check(reserve_inquiry($path, 'id7', $entry) === 'send', 'old records expire');
} finally {
    foreach ([$path, $path . '.lock'] as $file) {
        if (file_exists($file)) unlink($file);
    }
}
