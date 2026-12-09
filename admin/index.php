<?php
declare(strict_types=1);
require_once __DIR__ . '/auth.php';
require_admin($pdo);

$metrics = $pdo->query("SELECT COALESCE(SUM(CASE WHEN order_status != 'Cancelled' THEN total_amount ELSE 0 END),0) AS revenue, COUNT(*) AS orders, SUM(CASE WHEN order_status IN ('Order Placed','Processing') THEN 1 ELSE 0 END) AS pending FROM orders")->fetch();
$totalCustomers = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
$totalProducts = (int)$pdo->query('SELECT COUNT(*) FROM products')->fetchColumn();
$recentOrders = $pdo->query('SELECT * FROM orders ORDER BY id DESC LIMIT 8')->fetchAll();
$messages = $pdo->query('SELECT * FROM contact_messages ORDER BY id DESC LIMIT 5')->fetchAll();
$subscribers = $pdo->query('SELECT * FROM newsletter_subscribers ORDER BY id DESC LIMIT 10')->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Admin Dashboard — House of Rashid</title>
  <link rel="stylesheet" href="/assets/css/style.css">
</head>
<body>
<header class="site-header">
  <div class="container header-inner">
    <span class="brand-title">HOUSE OF RASHID · ADMIN</span>
    <nav class="main-nav">
      <a href="/admin/index.php" class="active">Overview</a>
      <a href="/admin/products.php">Products</a>
      <a href="/admin/orders.php">Orders</a>
      <a href="/admin/settings.php">Settings</a>
      <a href="/index.php">Storefront</a>
    </nav>
    <a href="/admin/logout.php" class="btn btn-gold" style="padding:0.45rem 0.9rem;">Sign Out</a>
  </div>
</header>
<div class="container section">
  <h1 style="margin-bottom:1.5rem;">Dashboard Overview</h1>
  <div class="grid-5" style="margin-bottom:2rem;">
    <div style="background:#fff;padding:1.25rem;border:1px solid rgba(19,13,10,0.1);"><div style="font-size:0.75rem;">Revenue</div><strong style="font-size:1.35rem;"><?= e(format_pkr($metrics['revenue'])) ?></strong></div>
    <div style="background:#fff;padding:1.25rem;border:1px solid rgba(19,13,10,0.1);"><div style="font-size:0.75rem;">Orders</div><strong style="font-size:1.35rem;"><?= (int)$metrics['orders'] ?></strong></div>
    <div style="background:#fff;padding:1.25rem;border:1px solid rgba(19,13,10,0.1);"><div style="font-size:0.75rem;">Pending</div><strong style="font-size:1.35rem;"><?= (int)$metrics['pending'] ?></strong></div>
    <div style="background:#fff;padding:1.25rem;border:1px solid rgba(19,13,10,0.1);"><div style="font-size:0.75rem;">Customers</div><strong style="font-size:1.35rem;"><?= $totalCustomers ?></strong></div>
    <div style="background:#fff;padding:1.25rem;border:1px solid rgba(19,13,10,0.1);"><div style="font-size:0.75rem;">Products</div><strong style="font-size:1.35rem;"><?= $totalProducts ?></strong></div>
  </div>
  <div class="grid-2">
    <div style="background:#fff;padding:1.5rem;border:1px solid rgba(19,13,10,0.1);">
      <h2 style="margin-bottom:1rem;">Recent Orders</h2>
      <?php foreach ($recentOrders as $o): ?>
        <div style="padding:0.5rem 0;border-bottom:1px solid rgba(19,13,10,0.08);display:flex;justify-content:space-between;">
          <span><?= e($o['order_number']) ?> · <?= e($o['full_name']) ?></span>
          <strong><?= e(format_pkr($o['total_amount'])) ?></strong>
        </div>
      <?php endforeach; ?>
    </div>
    <div style="background:#fff;padding:1.5rem;border:1px solid rgba(19,13,10,0.1);">
      <h2 style="margin-bottom:1rem;">Recent Inquiries &amp; Subscribers</h2>
      <?php foreach ($messages as $m): ?>
        <div style="padding:0.5rem 0;border-bottom:1px solid rgba(19,13,10,0.08);font-size:0.85rem;">
          <strong><?= e($m['subject']) ?></strong> — <?= e($m['full_name']) ?> (<?= e($m['email']) ?>)
        </div>
      <?php endforeach; ?>
      <p style="margin-top:1rem;font-size:0.82rem;">Newsletter subscribers: <?= count($subscribers) ?></p>
    </div>
  </div>
</div>
</body>
</html>
