<?php
declare(strict_types=1);
$pageTitle = 'Sign In — House of Rashid';
require_once __DIR__ . '/includes/header.php';
$err = $_SESSION['auth_error'] ?? '';
unset($_SESSION['auth_error']);
?>
<section class="section">
  <div class="container" style="max-width:460px;">
    <form method="post" action="/auth/login-handler.php" style="background:#fff;border:1px solid rgba(19,13,10,0.12);padding:2rem;display:grid;gap:1rem;">
      <?= csrf_field() ?>
      <h1 style="font-size:2rem;">Customer Sign In</h1>
      <?php if ($err): ?><p style="color:#9e1c24;font-size:0.85rem;"><?= e($err) ?></p><?php endif; ?>
      <input type="email" name="email" required placeholder="Email Address" class="form-input">
      <input type="password" name="password" required placeholder="Password" class="form-input">
      <button type="submit" class="btn btn-primary">Sign In</button>
      <div style="display:flex;justify-content:space-between;font-size:0.82rem;">
        <a href="/auth/forgot-password.php" style="color:var(--hr-burgundy);">Forgot Password?</a>
        <a href="/register.php">Create Account</a>
      </div>
    </form>
  </div>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
