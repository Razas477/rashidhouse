<?php
declare(strict_types=1);
require_once __DIR__ . '/auth.php';

$count = (int)$pdo->query('SELECT COUNT(*) FROM admins')->fetchColumn();
if ($count === 0) {
    header('Location: /admin/setup.php');
    exit;
}

$err = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $email = strtolower(trim($_POST['email'] ?? ''));
    $pass = $_POST['password'] ?? '';
    $stmt = $pdo->prepare('SELECT id, password_hash FROM admins WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $admin = $stmt->fetch();
    if (!$admin || !password_verify($pass, $admin['password_hash'])) {
        $err = 'Invalid administrator credentials.';
    } else {
        session_regenerate_id(true);
        $_SESSION['admin_id'] = (int)$admin['id'];
        header('Location: /admin/index.php');
        exit;
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Admin Sign In — House of Rashid</title>
  <link rel="stylesheet" href="/assets/css/style.css">
</head>
<body style="padding:4rem 1rem;">
  <div class="container" style="max-width:440px;background:#fff;border:1px solid rgba(19,13,10,0.12);padding:2rem;">
    <h1 style="font-size:1.85rem;margin-bottom:1rem;">Admin Sign In</h1>
    <?php if ($err): ?><p style="color:#9e1c24;font-size:0.85rem;margin-bottom:0.75rem;"><?= e($err) ?></p><?php endif; ?>
    <form method="post" style="display:grid;gap:0.9rem;">
      <?= csrf_field() ?>
      <input type="email" name="email" required placeholder="Admin Email" class="form-input">
      <input type="password" name="password" required placeholder="Password" class="form-input">
      <button type="submit" class="btn btn-primary">Sign In</button>
    </form>
  </div>
</body>
</html>
