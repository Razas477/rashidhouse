<?php
declare(strict_types=1);
$pageTitle = 'Forgot Password — House of Rashid';
require_once __DIR__ . '/../includes/header.php';

$msg = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $email = strtolower(trim($_POST['email'] ?? ''));
    $code = strtoupper(trim($_POST['reset_code'] ?? ''));
    $newPass = $_POST['new_password'] ?? '';

    if ($code !== '' && $newPass !== '') {
        $stmt = $pdo->prepare('SELECT id, reset_token_hash, reset_expires_at FROM users WHERE email = ?');
        $stmt->execute([$email]);
        $u = $stmt->fetch();
        if ($u && $u['reset_token_hash'] && strtotime($u['reset_expires_at']) > time() && password_verify($code, $u['reset_token_hash'])) {
            $upd = $pdo->prepare('UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL WHERE id = ?');
            $upd->execute([password_hash($newPass, PASSWORD_DEFAULT), $u['id']]);
            $msg = 'Password updated. You may now sign in.';
        } else {
            $msg = 'Invalid or expired reset code.';
        }
    } else {
        $stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
        $stmt->execute([$email]);
        if ($u = $stmt->fetch()) {
            $rawCode = strtoupper(bin2hex(random_bytes(4)));
            $upd = $pdo->prepare('UPDATE users SET reset_token_hash = ?, reset_expires_at = DATE_ADD(NOW(), INTERVAL 30 MINUTE) WHERE id = ?');
            $upd->execute([password_hash($rawCode, PASSWORD_DEFAULT), $u['id']]);
            $msg = 'Local XAMPP reset code (configure SMTP for email delivery): ' . $rawCode;
        } else {
            $msg = 'If an account matches this email, reset instructions have been issued.';
        }
    }
}
?>
<section class="section">
  <div class="container" style="max-width:460px;">
    <form method="post" style="background:#fff;border:1px solid rgba(19,13,10,0.12);padding:2rem;display:grid;gap:1rem;">
      <?= csrf_field() ?>
      <h1 style="font-size:1.85rem;">Reset Password</h1>
      <?php if ($msg): ?><p style="background:var(--hr-cream);padding:0.75rem;font-size:0.85rem;"><?= e($msg) ?></p><?php endif; ?>
      <input type="email" name="email" required placeholder="Registered Email" class="form-input">
      <input type="text" name="reset_code" placeholder="Reset Code (if issued)" class="form-input">
      <input type="password" name="new_password" minlength="8" placeholder="New Password (if resetting)" class="form-input">
      <button type="submit" class="btn btn-primary">Continue</button>
    </form>
  </div>
</section>
<?php require_once __DIR__ . '/../includes/footer.php'; ?>
