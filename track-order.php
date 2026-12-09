<?php
declare(strict_types=1);
$pageTitle = 'Track Your Order — House of Rashid';
require_once __DIR__ . '/includes/header.php';

$order = null;
$items = [];
$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $orderNum = strtoupper(trim($_POST['order_number'] ?? ''));
    $phone = preg_replace('/\D/', '', $_POST['phone'] ?? '');
    $stmt = $pdo->prepare('SELECT * FROM orders WHERE UPPER(order_number) = ? LIMIT 1');
    $stmt->execute([$orderNum]);
    $row = $stmt->fetch();
    if ($row && substr(preg_replace('/\D/', '', $row['phone']), -10) === substr($phone, -10) && strlen($phone) >= 7) {
        $order = $row;
        $it = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ?');
        $it->execute([$order['id']]);
        $items = $it->fetchAll();
    } else {
        $error = 'No matching order found for that order number and phone number.';
    }
}
$stages = ['Order Placed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered'];
?>
<section class="section">
  <div class="container" style="max-width:760px;">
    <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:2rem;margin-bottom:2rem;">
      <h1 style="font-size:2.2rem;margin-bottom:0.5rem;">Track Your Order</h1>
      <p style="font-size:0.88rem;color:rgba(19,13,10,0.7);margin-bottom:1.25rem;">Enter your order number and registered phone number.</p>
      <form method="post" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0.75rem;">
        <?= csrf_field() ?>
        <input type="text" name="order_number" required placeholder="Order Number (HR-2026-XXXX)" class="form-input">
        <input type="tel" name="phone" required placeholder="Phone Number" class="form-input">
        <button type="submit" class="btn btn-primary">Track Order</button>
      </form>
      <?php if ($error): ?><p style="color:#9e1c24;margin-top:0.75rem;font-size:0.85rem;"><?= e($error) ?></p><?php endif; ?>
    </div>

    <?php if ($order): ?>
      <?php $idx = array_search($order['order_status'], $stages, true); ?>
      <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:2rem;display:grid;gap:1.25rem;">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;">
          <strong>Order #<?= e($order['order_number']) ?></strong>
          <span><?= e($order['city']) ?>, <?= e($order['province']) ?></span>
          <strong><?= e(format_pkr($order['total_amount'])) ?></strong>
        </div>
        <div class="grid-5" style="gap:0.5rem;">
          <?php foreach ($stages as $i => $st): ?>
            <div style="padding:0.65rem;text-align:center;font-size:0.72rem;font-weight:600;border:1px solid rgba(19,13,10,0.12);<?= ($idx !== false && $i <= $idx) ? 'background:var(--hr-burgundy);color:#fff;' : 'background:var(--hr-cream);' ?>">
              <?= e($st) ?>
            </div>
          <?php endforeach; ?>
        </div>
      </div>
    <?php endif; ?>
  </div>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
