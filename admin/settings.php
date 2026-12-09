<?php
declare(strict_types=1);
require_once __DIR__ . '/auth.php';
require_admin($pdo);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $stmt = $pdo->prepare('INSERT INTO website_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)');
    foreach (($_POST['settings'] ?? []) as $k => $v) {
        $stmt->execute([preg_replace('/[^a-z0-9_]/', '', (string)$k), trim((string)$v)]);
    }
    $saved = 'Website settings updated.';
}
$rows = $pdo->query('SELECT setting_key, setting_value FROM website_settings ORDER BY setting_key ASC')->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Website Settings — House of Rashid</title>
  <link rel="stylesheet" href="/assets/css/style.css">
</head>
<body>
<header class="site-header">
  <div class="container header-inner">
    <span class="brand-title">HOUSE OF RASHID · ADMIN</span>
    <nav class="main-nav">
      <a href="/admin/index.php">Overview</a>
      <a href="/admin/products.php">Products</a>
      <a href="/admin/orders.php">Orders</a>
      <a href="/admin/settings.php" class="active">Settings</a>
    </nav>
    <a href="/admin/logout.php" class="btn btn-gold" style="padding:0.45rem 0.9rem;">Sign Out</a>
  </div>
</header>
<div class="container section" style="max-width:760px;">
  <h1 style="margin-bottom:1.25rem;">Website Settings</h1>
  <?php if (!empty($saved)): ?><p style="color:var(--hr-burgundy);font-weight:600;margin-bottom:1rem;"><?= e($saved) ?></p><?php endif; ?>
  <form method="post" style="background:#fff;padding:1.75rem;border:1px solid rgba(19,13,10,0.1);display:grid;gap:0.9rem;">
    <?= csrf_field() ?>
    <?php foreach ($rows as $r): ?>
      <label style="display:grid;gap:0.25rem;font-size:0.8rem;font-weight:600;">
        <span><?= e(strtoupper(str_replace('_', ' ', $r['setting_key']))) ?></span>
        <input type="text" name="settings[<?= e($r['setting_key']) ?>]" value="<?= e($r['setting_value']) ?>" class="form-input">
      </label>
    <?php endforeach; ?>
    <button type="submit" class="btn btn-primary" style="justify-self:start;">Save Settings</button>
  </form>
</div>
</body>
</html>
