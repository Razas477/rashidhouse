<?php
declare(strict_types=1);
$pageTitle = 'Order Details — House of Rashid';
require_once __DIR__ . '/../includes/header.php';

if (empty($_SESSION['user_id'])) {
    header('Location: /login.php');
    exit;
}

$orderNum = trim($_GET['order'] ?? '');
$stmt = $pdo->prepare('SELECT * FROM orders WHERE order_number = ? AND user_id = ? LIMIT 1');
$stmt->execute([$orderNum, $_SESSION['user_id']]);
$order = $stmt->fetch();
?>
<section class="section">
  <div class="container" style="max-width:740px;">
    <?php if (!$order): ?>
      <p>Order not found.</p>
    <?php else: ?>
      <?php
      $it = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ?');
      $it->execute([$order['id']]);
      $items = $it->fetchAll();
      ?>
      <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:2rem;display:grid;gap:1rem;">
        <h1>Order #<?= e($order['order_number']) ?></h1>
        <p>Status: <strong><?= e($order['order_status']) ?></strong> · Payment: <strong><?= e($order['payment_method']) ?></strong></p>
        <?php foreach ($items as $item): ?>
          <div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(19,13,10,0.08);padding:0.5rem 0;">
            <span><?= e($item['product_name']) ?> × <?= (int)$item['quantity'] ?></span>
            <strong><?= e(format_pkr($item['line_total'])) ?></strong>
          </div>
        <?php endforeach; ?>
        <div style="display:flex;justify-content:space-between;font-weight:700;">
          <span>Total</span><span><?= e(format_pkr($order['total_amount'])) ?></span>
        </div>
      </div>
    <?php endif; ?>
  </div>
</section>
<?php require_once __DIR__ . '/../includes/footer.php'; ?>
