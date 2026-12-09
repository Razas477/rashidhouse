<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/app.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/security.php';

require_csrf();
$id = (int)($_POST['cart_item_id'] ?? 0);
$qty = max(1, min(20, (int)($_POST['quantity'] ?? 1)));
$stmt = $pdo->prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND session_id = ?');
$stmt->execute([$qty, $id, session_id()]);
header('Location: /cart.php');
exit;
