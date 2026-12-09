<?php
declare(strict_types=1);
$pageTitle = 'My Account — House of Rashid';
require_once __DIR__ . '/../includes/header.php';

if (empty($_SESSION['user_id'])) {
    header('Location: /login.php');
    exit;
}

$uid = (int)$_SESSION['user_id'];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $upd = $pdo->prepare('UPDATE users SET full_name = ?, phone = ?, address = ?, city = ?, province = ? WHERE id = ?');
    $upd->execute([
        trim($_POST['full_name'] ?? ''),
        trim($_POST['phone'] ?? ''),
        trim($_POST['address'] ?? ''),
        trim($_POST['city'] ?? ''),
        trim($_POST['province'] ?? ''),
        $uid,
    ]);
    $saved = 'Profile updated.';
}

$stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
$stmt->execute([$uid]);
$user = $stmt->fetch();

$ordStmt = $pdo->prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC');
$ordStmt->execute([$uid]);
$orders = $ordStmt->fetchAll();
?>
<section class="section">
  <div class="container">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2rem;">
      <h1>Welcome, <?= e($user['full_name']) ?></h1>
      <a href="/auth/logout.php" class="btn btn-outline">Sign Out</a>
    </div>
    <div class="grid-2" style="align-items:start;">
      <form method="post" style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1.75rem;display:grid;gap:0.9rem;">
        <?= csrf_field() ?>
        <h2>Profile Management</h2>
        <?php if (!empty($saved)): ?><p style="color:var(--hr-burgundy);font-weight:600;"><?= e($saved) ?></p><?php endif; ?>
        <input type="text" name="full_name" required value="<?= e($user['full_name']) ?>" class="form-input">
        <input type="tel" name="phone" required value="<?= e($user['phone']) ?>" class="form-input">
        <input type="text" name="address" value="<?= e($user['address'] ?? '') ?>" placeholder="Address" class="form-input">
        <input type="text" name="city" value="<?= e($user['city'] ?? '') ?>" placeholder="City" class="form-input">
        <input type="text" name="province" value="<?= e($user['province'] ?? '') ?>" placeholder="Province" class="form-input">
        <button type="submit" class="btn btn-primary" style="justify-self:start;">Save Changes</button>
      </form>
      <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1.75rem;">
        <h2 style="margin-bottom:1rem;">My Orders (<?= count($orders) ?>)</h2>
        <?php foreach ($orders as $o): ?>
          <div style="padding:0.75rem 0;border-bottom:1px solid rgba(19,13,10,0.08);display:flex;justify-content:space-between;">
            <a href="/account/order-details.php?order=<?= urlencode($o['order_number']) ?>" style="font-weight:600;color:var(--hr-burgundy);"><?= e($o['order_number']) ?></a>
            <span><?= e($o['order_status']) ?></span>
            <strong><?= e(format_pkr($o['total_amount'])) ?></strong>
          </div>
        <?php endforeach; ?>
      </div>
    </div>
  </div>
</section>
<?php require_once __DIR__ . '/../includes/footer.php'; ?>
