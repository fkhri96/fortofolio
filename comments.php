<?php
/**
 * comments.php: backend komentar portofolio (PHP 7.4+, tanpa database).
 * Upload ke folder yang sama dengan index.html di hosting yang mendukung PHP.
 * Komentar disimpan di comments_data.php (dibuat otomatis, tidak bisa dibuka langsung dari browser).
 */
const ADMIN_KEY    = '';   // isi kata sandi untuk bisa menghapus komentar: comments.php?action=delete&id=ID&key=KATASANDI
const ALLOW_ORIGIN = '';   // kosong = hanya situs yang sama. Isi 'https://domainmu.com' bila index.html ada di domain lain
const MAX_NAME = 40;
const MAX_MSG = 500;
const MAX_STORED = 1000;
const COOLDOWN = 30;       // detik jeda antar komentar dari satu IP
const DATA_FILE = __DIR__ . '/comments_data.php';
const GUARD = "<?php http_response_code(403); exit; ?>\n";

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (ALLOW_ORIGIN !== '') {
    header('Access-Control-Allow-Origin: ' . ALLOW_ORIGIN);
    header('Access-Control-Allow-Headers: Content-Type');
}
$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'OPTIONS') { http_response_code(204); exit; }

function out(array $d, int $code = 200): void {
    http_response_code($code);
    echo json_encode($d, JSON_UNESCAPED_UNICODE);
    exit;
}
function clean(string $s): string {
    if (!mb_check_encoding($s, 'UTF-8')) return '';
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s);
    return trim(preg_replace("/\r\n?/", "\n", $s));
}
function read_all($fh): array {
    rewind($fh);
    $raw = stream_get_contents($fh);
    $pos = strpos($raw, "\n");
    $d = json_decode($pos === false ? '' : substr($raw, $pos + 1), true);
    return is_array($d) ? $d : [];
}
function write_all($fh, array $items): void {
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, GUARD . json_encode($items, JSON_UNESCAPED_UNICODE));
    fflush($fh);
}

$fh = fopen(DATA_FILE, 'c+');
if (!$fh) out(['error' => 'Server belum bisa menyimpan komentar.'], 500);
flock($fh, LOCK_EX);
$items = read_all($fh);
$action = $_GET['action'] ?? '';

if ($action === 'delete') {
    if (ADMIN_KEY === '' || !hash_equals(ADMIN_KEY, (string)($_GET['key'] ?? ''))) out(['error' => 'Tidak diizinkan.'], 403);
    $id = (string)($_GET['id'] ?? '');
    $items = array_values(array_filter($items, fn($c) => $c['id'] !== $id));
    write_all($fh, $items);
    out(['ok' => true, 'total' => count($items)]);
}

if ($method === 'GET') {
    $limit = max(1, min(50, (int)($_GET['limit'] ?? 10)));
    $offset = max(0, (int)($_GET['offset'] ?? 0));
    out(['total' => count($items), 'items' => array_slice($items, $offset, $limit)]);
}

if ($method !== 'POST') out(['error' => 'Metode tidak didukung.'], 405);

$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) $in = $_POST;
if (clean((string)($in['website'] ?? '')) !== '') out(['ok' => true]);   // honeypot: bot dianggap sukses, tidak disimpan

$name = clean((string)($in['name'] ?? ''));
$msg  = preg_replace("/\n{3,}/", "\n\n", clean((string)($in['message'] ?? '')));
if (mb_strlen($name) < 2 || mb_strlen($name) > MAX_NAME) out(['error' => 'Nama harus 2 sampai ' . MAX_NAME . ' karakter.'], 400);
if (mb_strlen($msg) < 3 || mb_strlen($msg) > MAX_MSG) out(['error' => 'Komentar harus 3 sampai ' . MAX_MSG . ' karakter.'], 400);
if (preg_match('~https?://|www\.~i', $name . ' ' . $msg)) out(['error' => 'Komentar tidak boleh berisi link.'], 400);

$lock = sys_get_temp_dir() . '/cmt_' . md5(($_SERVER['REMOTE_ADDR'] ?? '0') . __DIR__);
if (is_file($lock) && time() - filemtime($lock) < COOLDOWN) out(['error' => 'Tunggu sebentar sebelum mengirim komentar lagi.'], 429);

array_unshift($items, ['id' => bin2hex(random_bytes(6)), 'name' => $name, 'msg' => $msg, 'ts' => time()]);
write_all($fh, array_slice($items, 0, MAX_STORED));
touch($lock);
out(['ok' => true], 201);
