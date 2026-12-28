<?php
// avisar.php - App de horas, Estudio Borrione.
// Manda los mails de los pedidos (pedido nuevo -> administradores; respuesta -> quien lo pidió)
// desde appestadisticas@estudioborrione.com.ar con el correo del propio hosting (sin claves guardadas).
// Va en el hosting del estudio: public_html/app-horas/avisar.php
// Solo acepta pedidos de la app (appestadisticas.github.io), de una cuenta del estudio con la sesión abierta,
// y solo manda a direcciones @estudioborrione.com.ar.

const ORIGEN   = 'https://appestadisticas.github.io';
const API_KEY  = 'AIzaSyCAx0YYGQMQfTUoZJHSKDXu3RjOJsF6JOs'; // la misma de config.js (pública)
const DOMINIO  = '@estudioborrione.com.ar';
const DE       = 'appestadisticas@estudioborrione.com.ar';
const NOMBRE   = 'App Estadisticas EB';
const MAX_HORA = 40;   // mails por cuenta por hora
const MAX_PARA = 15;   // destinatarios por mail

header('Access-Control-Allow-Origin: ' . ORIGEN);
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Vary: Origin');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function fin($codigo, $msg) { http_response_code($codigo); echo json_encode(['ok' => $codigo === 200, 'msg' => $msg], JSON_UNESCAPED_UNICODE); exit; }

$metodo = $_SERVER['REQUEST_METHOD'] ?? '';
if ($metodo === 'OPTIONS') { http_response_code(204); exit; }
// Abrirlo en el navegador sirve para ver que está bien subido.
if ($metodo === 'GET') fin(200, 'avisar.php está funcionando' . (function_exists('mail') ? '' : ' (OJO: este hosting no tiene mail())'));
if ($metodo !== 'POST') fin(405, 'Solo POST');
if (($_SERVER['HTTP_ORIGIN'] ?? '') !== ORIGEN) fin(403, 'Origen no permitido');

$datos = json_decode(file_get_contents('php://input', false, null, 0, 20000), true);
if (!is_array($datos)) fin(400, 'Datos inválidos');

// ---- Quién lo pide: la sesión de Firebase se confirma con Google ----
function postJson($url, $cuerpo) {
  $json = json_encode($cuerpo);
  if (function_exists('curl_init')) {
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $json, CURLOPT_RETURNTRANSFER => true,
      CURLOPT_HTTPHEADER => ['Content-Type: application/json'], CURLOPT_TIMEOUT => 10]);
    $r = curl_exec($c); curl_close($c);
  } else {
    $r = @file_get_contents($url, false, stream_context_create(['http' => ['method' => 'POST',
      'header' => "Content-Type: application/json\r\n", 'content' => $json, 'timeout' => 10, 'ignore_errors' => true]]));
  }
  return $r ? json_decode($r, true) : null;
}
$token = (string)($datos['token'] ?? '');
if ($token === '' || strlen($token) > 4000) fin(401, 'Falta la sesión');
$r = postJson('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' . API_KEY, ['idToken' => $token]);
$cuenta = $r['users'][0] ?? null;
if (!$cuenta) fin(401, 'Sesión vencida o inválida');
$quien = strtolower($cuenta['email'] ?? '');
if (empty($cuenta['emailVerified']) || substr($quien, -strlen(DOMINIO)) !== DOMINIO) fin(403, 'Cuenta no habilitada');

// ---- Límite por hora (archivos en una carpeta privada) ----
$dir = __DIR__ . '/.avisos';
if (!is_dir($dir)) { @mkdir($dir, 0700); @file_put_contents($dir . '/.htaccess', "Require all denied\nDeny from all\n"); }
$marca = $dir . '/' . md5($cuenta['localId'] ?? $quien) . '.json';
$ahora = time();
$veces = array_values(array_filter((array)json_decode(@file_get_contents($marca), true), function ($t) use ($ahora) { return $t > $ahora - 3600; }));
if (count($veces) >= MAX_HORA) fin(429, 'Demasiados mails en una hora');

// ---- Destinatarios y texto ----
$para = [];
foreach ((array)($datos['para'] ?? []) as $x) {
  $x = strtolower(trim((string)$x));
  if (filter_var($x, FILTER_VALIDATE_EMAIL) && substr($x, -strlen(DOMINIO)) === DOMINIO) $para[$x] = true;
}
$para = array_keys($para);
if (!$para) fin(400, 'Sin destinatarios del estudio');
if (count($para) > MAX_PARA) fin(400, 'Demasiados destinatarios');
$limpio = function ($t, $max) { return mb_substr(str_replace("\0", '', (string)$t), 0, $max, 'UTF-8'); };
$asunto = trim(preg_replace('/[\r\n]+/', ' ', $limpio($datos['asunto'] ?? '', 150)));
$texto = $limpio($datos['texto'] ?? '', 4000);
if ($asunto === '' || trim($texto) === '') fin(400, 'Falta asunto o texto');
$texto .= "\n\n--\nAviso automático de la App de horas (lo generó " . $quien . ").";

$b64 = function ($t) { return '=?UTF-8?B?' . base64_encode($t) . '?='; };
$cabeceras = implode("\r\n", [
  'From: ' . $b64(NOMBRE) . ' <' . DE . '>',
  'Reply-To: ' . $quien,
  'MIME-Version: 1.0',
  'Content-Type: text/plain; charset=UTF-8',
  'Content-Transfer-Encoding: base64',
  'X-Mailer: App de horas EB',
]);
$cuerpo = chunk_split(base64_encode(str_replace(["\r\n", "\n"], ["\n", "\r\n"], $texto)));
$ok = @mail(implode(', ', $para), $b64($asunto), $cuerpo, $cabeceras, '-f' . DE);

$veces[] = $ahora; @file_put_contents($marca, json_encode($veces), LOCK_EX);
@file_put_contents($dir . '/log.txt', date('Y-m-d H:i') . ' ' . $quien . ' -> ' . implode(',', $para) . ' | ' . $asunto . ' | ' . ($ok ? 'ok' : 'ERROR') . "\n", FILE_APPEND | LOCK_EX);
fin($ok ? 200 : 500, $ok ? 'Enviado' : 'El hosting no pudo mandar el mail');
