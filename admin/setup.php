<?php
declare(strict_types=1);
require_once __DIR__ . '/auth.php';

$count = (int)$pdo->query('SELECT COUNT(*) FROM admins')->fetchColumn();
if ($count > 0) {
    header('Location: /admin/login.php');
    exit;
}

$err = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $name = trim($_POST['name'] ?? '');
    $email = strtolower(trim($_POST['email'] ?? ''));
    $pass = $_POST['password'] ?? '';
    if (!$name || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($pass) < 8) {
        $err = 'Name, valid email, and a password of at least 8 characters are required.';
    } else {
        $stmt = $pdo->prepare('INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, "super_admin")');
        $stmt->execute([$name, $email, password_hash($pass, PASSWORD_DEFAULT)]);
        session_regenerate_id(true);
        $_SESSION['admin_id'] = (int)$pdo->lastInsertId();
        header('Location: /admin/index.php');
        exit;
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Admin First-Run Setup — House of Rashid</title>
  <link rel="stylesheet" href="/assets/css/style.css">
</head>
<body style="padding:4rem 1rem;">
  <div class="container" style="max-width:460px;background:#fff;border:1px solid rgba(19,13,10,0.12);padding:2rem;">
    <h1 style="font-size:1.85rem;margin-bottom:0.5rem;">Claim Admin Account</h1>
    <p style="font-size:0.84rem;color:rgba(19,13,10,0.7);margin-bottom:1.25rem;">First-run setup: create the store administrator account. This page locks automatically once claimed.</p>
    <?php if ($err): ?><p style="color:#9e1c24;font-size:0.85rem;margin-bottom:0.75rem;"><?= e($err) ?></p><?php endif; ?>
    <form method="post" style="display:grid;gap:0.9rem;">
      <?= csrf_field() ?>
      <input type="text" name="name" required placeholder="Administrator Name" class="form-input">
      <input type="email" name="email" required placeholder="Admin Email" class="form-input">
      <input type="password" name="password" required minlength="8" placeholder="Password (min 8 chars)" class="form-input">
      <button type="submit" class="btn btn-primary">Claim Admin Access</button>
    </form>
  </div>
</body>
</html>
