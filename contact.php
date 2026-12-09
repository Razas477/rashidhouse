<?php
declare(strict_types=1);
$pageTitle = 'Contact Us — House of Rashid';
require_once __DIR__ . '/includes/header.php';

$sent = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $name = trim($_POST['full_name'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $phone = trim($_POST['phone'] ?? '');
    $subject = trim($_POST['subject'] ?? '');
    $message = trim($_POST['message'] ?? '');
    if ($name && $email && $subject && $message) {
        $stmt = $pdo->prepare('INSERT INTO contact_messages (full_name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)');
        $stmt->execute([$name, $email, $phone, $subject, $message]);
        $sent = 'Thank you. Your inquiry has been recorded.';
    }
}
?>
<section class="section">
  <div class="container grid-2" style="gap:2.5rem;align-items:start;">
    <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:2rem;display:grid;gap:1rem;">
      <h1 style="font-size:2.2rem;">Contact Concierge</h1>
      <p style="font-size:0.88rem;color:rgba(19,13,10,0.7);">All contact details below are editable via the Admin Settings page.</p>
      <div><strong>Phone:</strong> <?= e($settings['contact_phone'] ?? '') ?></div>
      <div><strong>WhatsApp:</strong> <?= e($settings['contact_whatsapp'] ?? '') ?></div>
      <div><strong>Email:</strong> <?= e($settings['contact_email'] ?? '') ?></div>
      <div><strong>Address:</strong> <?= e($settings['contact_address'] ?? '') ?></div>
    </div>
    <form method="post" style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:2rem;display:grid;gap:0.9rem;">
      <?= csrf_field() ?>
      <h2 style="font-size:1.5rem;">Send a Message</h2>
      <?php if ($sent): ?><p style="color:var(--hr-burgundy);font-weight:600;"><?= e($sent) ?></p><?php endif; ?>
      <input type="text" name="full_name" required placeholder="Full Name" class="form-input">
      <input type="email" name="email" required placeholder="Email Address" class="form-input">
      <input type="tel" name="phone" placeholder="Phone Number" class="form-input">
      <input type="text" name="subject" required placeholder="Subject" class="form-input">
      <textarea name="message" required rows="4" placeholder="Message" class="form-textarea"></textarea>
      <button type="submit" class="btn btn-primary" style="justify-self:start;">Send Message</button>
    </form>
  </div>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
