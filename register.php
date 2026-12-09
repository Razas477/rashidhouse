<?php
declare(strict_types=1);
$pageTitle = 'Create Account — House of Rashid';
require_once __DIR__ . '/includes/header.php';
$err = $_SESSION['auth_error'] ?? '';
unset($_SESSION['auth_error']);
?>
<section class="section">
  <div class="container" style="max-width:460px;">
    <form method="post" action="/auth/register-handler.php" style="background:#fff;border:1px solid rgba(19,13,10,0.12);padding:2rem;display:grid;gap:1rem;">
      <?= csrf_field() ?>
      <h1 style="font-size:2rem;">Create Account</h1>
      <?php if ($err): ?><p style="color:#9e1c24;font-size:0.85rem;"><?= e($err) ?></p><?php endif; ?>
      <input type="text" name="full_name" required placeholder="Full Name" class="form-input">
      <input type="tel" name="phone" required placeholder="Phone Number (03XX-XXXXXXX)" class="form-input">
      <input type="email" name="email" required placeholder="Email Address" class="form-input">
      <input type="password" name="password" required minlength="8" placeholder="Password (min 8 chars)" class="form-input">
      <button type="submit" class="btn btn-primary">Register</button>
      <a href="/login.php" style="font-size:0.82rem;color:var(--hr-burgundy);">Already registered? Sign In</a>
    </form>
  </div>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
