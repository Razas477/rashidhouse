<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/app.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/security.php';

require_csrf();
$id = (int)($_POST['cart_item_id'] ?? 0);
$stmt = $pdo->prepare('DELETE FROM cart_items WHERE id = ? AND session_id = ?');
$stmt->execute([$id, session_id()]);
header('Location: /cart.php');
exit;
