<?php
declare(strict_types=1);
$pageTitle = 'Order Confirmed — House of Rashid';
require_once __DIR__ . '/../includes/header.php';

$orderNum = trim($_GET['order'] ?? ($_SESSION['last_order_number'] ?? ''));
$stmt = $pdo->prepare('SELECT * FROM orders WHERE order_number = ? LIMIT 1');
$stmt->execute([$orderNum]);
$order = $stmt->fetch();
$items = [];
if ($order) {
    $it = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ?');
    $it->execute([$order['id']]);
    $items = $it->fetchAll();
}
?>
<section class="section">
  <div class="container" style="max-width:740px;">
    <?php if (!$order): ?>
      <p>Order confirmation unavailable.</p>
    <?php else: ?>
      <div style="background:#fff;border:1px solid rgba(19,13,10,0.12);padding:2.5rem;display:grid;gap:1.25rem;">
        <p style="font-size:0.75rem;letter-spacing:0.2em;text-transform:uppercase;color:var(--hr-burgundy);">Order Confirmed</p>
        <h1 style="font-size:2.2rem;">Thank you, <?= e($order['full_name']) ?></h1>
        <div style="background:var(--hr-cream);padding:1rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;">
          <div><strong>Order #:</strong> <?= e($order['order_number']) ?></div>
          <div><strong>Payment:</strong> <?= e($order['payment_method']) ?> (<?= e($order['payment_status']) ?>)</div>
          <div><strong>Status:</strong> <?= e($order['order_status']) ?></div>
        </div>
        <?php if ($order['payment_method'] !== 'Cash on Delivery'): ?>
          <p style="font-size:0.85rem;background:rgba(74,16,25,0.06);padding:0.85rem;">
            <strong>Manual Transfer Notice:</strong> <?= e($settings['bank_transfer_instructions'] ?? '') ?>
          </p>
        <?php endif; ?>
        <div>
          <?php foreach ($items as $it): ?>
            <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid rgba(19,13,10,0.08);">
              <span><?= e($it['product_name']) ?> × <?= (int)$it['quantity'] ?></span>
              <strong><?= e(format_pkr($it['line_total'])) ?></strong>
            </div>
          <?php endforeach; ?>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:1.15rem;font-weight:700;">
          <span>Total</span><span><?= e(format_pkr($order['total_amount'])) ?></span>
        </div>
        <div style="display:flex;gap:0.75rem;">
          <a href="/track-order.php" class="btn btn-primary">Track Order</a>
          <a href="/index.php" class="btn btn-outline">Return Home</a>
        </div>
      </div>
    <?php endif; ?>
  </div>
</section>
<?php require_once __DIR__ . '/../includes/footer.php'; ?>
