<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/app.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/security.php';

header('Content-Type: application/json');
require_csrf();

$input = json_decode(file_get_contents('php://input') ?: '{}', true);
$productId = (int)($input['product_id'] ?? 0);
$sid = session_id();
$uid = $_SESSION['user_id'] ?? null;

$check = $pdo->prepare('SELECT id FROM wishlist WHERE session_id = ? AND product_id = ?');
$check->execute([$sid, $productId]);
$existing = $check->fetch();

if ($existing) {
    $del = $pdo->prepare('DELETE FROM wishlist WHERE id = ?');
    $del->execute([$existing['id']]);
    echo json_encode(['saved' => false]);
} else {
    $ins = $pdo->prepare('INSERT INTO wishlist (session_id, user_id, product_id) VALUES (?, ?, ?)');
    $ins->execute([$sid, $uid, $productId]);
    echo json_encode(['saved' => true]);
}
