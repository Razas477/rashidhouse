<?php
declare(strict_types=1);
require_once __DIR__ . '/auth.php';
require_admin($pdo);

$stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ?');
$stmt->execute([(int)($_GET['id'] ?? 0)]);
$order = $stmt->fetch();
if (!$order) exit('Invoice not found.');
$it = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ?');
$it->execute([$order['id']]);
$items = $it->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Invoice <?= e($order['order_number']) ?></title>
  <link rel="stylesheet" href="/assets/css/style.css">
</head>
<body style="background:#fff;padding:2rem;">
  <div class="container" style="max-width:720px;border:1px solid #130D0A;padding:2rem;">
    <h1>HOUSE OF RASHID — INVOICE</h1>
    <p>Order #: <strong><?= e($order['order_number']) ?></strong></p>
    <p>Customer: <?= e($order['full_name']) ?> · <?= e($order['phone']) ?></p>
    <p>Address: <?= e($order['address']) ?>, <?= e($order['city']) ?>, <?= e($order['province']) ?></p>
    <hr style="margin:1rem 0;">
    <?php foreach ($items as $item): ?>
      <div style="display:flex;justify-content:space-between;padding:0.4rem 0;">
        <span><?= e($item['product_name']) ?> × <?= (int)$item['quantity'] ?></span>
        <strong><?= e(format_pkr($item['line_total'])) ?></strong>
      </div>
    <?php endforeach; ?>
    <hr style="margin:1rem 0;">
    <div style="display:flex;justify-content:space-between;font-size:1.2rem;font-weight:700;">
      <span>Total</span><span><?= e(format_pkr($order['total_amount'])) ?></span>
    </div>
    <button onclick="window.print()" class="btn btn-primary" style="margin-top:1.5rem;">Print Invoice</button>
  </div>
</body>
</html>
