<?php
declare(strict_types=1);
require_once __DIR__ . '/auth.php';
require_admin($pdo);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $stmt = $pdo->prepare('UPDATE orders SET order_status = ?, payment_status = ? WHERE id = ?');
    $stmt->execute([$_POST['order_status'], $_POST['payment_status'], (int)$_POST['id']]);
    header('Location: /admin/orders.php');
    exit;
}

$orders = $pdo->query('SELECT * FROM orders ORDER BY id DESC')->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Manage Orders — House of Rashid</title>
  <link rel="stylesheet" href="/assets/css/style.css">
</head>
<body>
<header class="site-header">
  <div class="container header-inner">
    <span class="brand-title">HOUSE OF RASHID · ADMIN</span>
    <nav class="main-nav">
      <a href="/admin/index.php">Overview</a>
      <a href="/admin/products.php">Products</a>
      <a href="/admin/orders.php" class="active">Orders</a>
      <a href="/admin/settings.php">Settings</a>
    </nav>
    <a href="/admin/logout.php" class="btn btn-gold" style="padding:0.45rem 0.9rem;">Sign Out</a>
  </div>
</header>
<div class="container section">
  <h1 style="margin-bottom:1.5rem;">Order Management</h1>
  <?php foreach ($orders as $o): ?>
    <form method="post" style="background:#fff;padding:1rem;border:1px solid rgba(19,13,10,0.1);margin-bottom:0.85rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;align-items:center;">
      <?= csrf_field() ?>
      <input type="hidden" name="id" value="<?= (int)$o['id'] ?>">
      <div>
        <strong><?= e($o['order_number']) ?></strong> — <?= e($o['full_name']) ?> (<?= e($o['phone']) ?>)
        <div style="font-size:0.8rem;color:rgba(19,13,10,0.65);"><?= e($o['city']) ?> · <?= e(format_pkr($o['total_amount'])) ?> · <?= e($o['payment_method']) ?></div>
      </div>
      <div style="display:flex;gap:0.5rem;align-items:center;">
        <select name="order_status" class="form-select">
          <?php foreach (['Order Placed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'] as $st): ?>
            <option value="<?= $st ?>" <?= $o['order_status'] === $st ? 'selected' : '' ?>><?= $st ?></option>
          <?php endforeach; ?>
        </select>
        <select name="payment_status" class="form-select">
          <?php foreach (['Pending', 'Awaiting Verification', 'Paid', 'Refunded'] as $ps): ?>
            <option value="<?= $ps ?>" <?= $o['payment_status'] === $ps ? 'selected' : '' ?>><?= $ps ?></option>
          <?php endforeach; ?>
        </select>
        <button type="submit" class="btn btn-primary" style="padding:0.5rem 0.9rem;">Save</button>
        <a href="/admin/invoice.php?id=<?= (int)$o['id'] ?>" class="btn btn-outline" style="padding:0.5rem 0.9rem;">Invoice</a>
      </div>
    </form>
  <?php endforeach; ?>
</div>
</body>
</html>
