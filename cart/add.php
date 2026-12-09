<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/app.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/security.php';
require_once __DIR__ . '/../includes/functions.php';

header('Content-Type: application/json');
require_csrf();

$input = json_decode(file_get_contents('php://input') ?: '{}', true);
$productId = (int)($input['product_id'] ?? ($_POST['product_id'] ?? 0));
$qty = max(1, min(20, (int)($input['quantity'] ?? ($_POST['quantity'] ?? 1))));

$stmt = $pdo->prepare('SELECT id, stock FROM products WHERE id = ?');
$stmt->execute([$productId]);
$product = $stmt->fetch();
if (!$product) {
    http_response_code(404);
    echo json_encode(['error' => 'Product not found.']);
    exit;
}

$sid = session_id();
$uid = $_SESSION['user_id'] ?? null;
$check = $pdo->prepare('SELECT id, quantity FROM cart_items WHERE session_id = ? AND product_id = ?');
$check->execute([$sid, $productId]);
$existing = $check->fetch();

if ($existing) {
    $newQty = min((int)$product['stock'], (int)$existing['quantity'] + $qty);
    $upd = $pdo->prepare('UPDATE cart_items SET quantity = ? WHERE id = ?');
    $upd->execute([$newQty, $existing['id']]);
} else {
    $ins = $pdo->prepare('INSERT INTO cart_items (session_id, user_id, product_id, quantity) VALUES (?, ?, ?, ?)');
    $ins->execute([$sid, $uid, $productId, min((int)$product['stock'], $qty)]);
}

echo json_encode(get_cart_summary($pdo));
