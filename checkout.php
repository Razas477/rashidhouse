<?php
declare(strict_types=1);
$pageTitle = 'Checkout — House of Rashid';
require_once __DIR__ . '/includes/header.php';
$cart = get_cart_summary($pdo);

$userRow = [];
if (!empty($_SESSION['user_id'])) {
    $u = $pdo->prepare('SELECT full_name, phone, email, address, city, province FROM users WHERE id = ?');
    $u->execute([$_SESSION['user_id']]);
    $userRow = $u->fetch() ?: [];
}
?>
<section class="section">
  <div class="container">
    <h1 style="font-size:2.3rem;margin-bottom:1.5rem;">Checkout</h1>
    <?php if (empty($cart['items'])): ?>
      <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:2rem;">
        <p>Your bag is empty. <a href="/perfumes.php" style="color:var(--hr-burgundy);font-weight:600;">Explore Perfumes</a></p>
      </div>
    <?php else: ?>
      <form method="post" action="/checkout/place-order.php" class="grid-2" style="align-items:start;">
        <?= csrf_field() ?>
        <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1.75rem;display:grid;gap:1rem;">
          <h2 style="font-size:1.4rem;">Billing &amp; Shipping Details</h2>
          <input type="text" name="full_name" required value="<?= e($userRow['full_name'] ?? '') ?>" placeholder="Full Name *" class="form-input">
          <input type="tel" name="phone" required value="<?= e($userRow['phone'] ?? '') ?>" placeholder="Phone Number (03XX-XXXXXXX) *" class="form-input">
          <input type="email" name="email" required value="<?= e($userRow['email'] ?? '') ?>" placeholder="Email Address *" class="form-input">
          <textarea name="address" required rows="3" placeholder="Complete Street Address *" class="form-textarea"><?= e($userRow['address'] ?? '') ?></textarea>
          <input type="text" name="city" required value="<?= e($userRow['city'] ?? '') ?>" placeholder="City *" class="form-input">
          <select name="province" required class="form-select">
            <?php foreach (['Punjab', 'Sindh', 'Islamabad Capital Territory', 'Khyber Pakhtunkhwa', 'Balochistan', 'Gilgit-Baltistan', 'Azad Jammu & Kashmir'] as $prov): ?>
              <option value="<?= e($prov) ?>" <?= (($userRow['province'] ?? 'Punjab') === $prov) ? 'selected' : '' ?>><?= e($prov) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1.75rem;display:grid;gap:1rem;">
          <h2 style="font-size:1.4rem;">Payment Method</h2>
          <?php foreach ([
            'Cash on Delivery' => 'Pay cash upon courier delivery nationwide.',
            'Bank Transfer' => 'Manual transfer — saved as Awaiting Verification.',
            'JazzCash' => 'Manual JazzCash transfer — saved as Awaiting Verification.',
            'Easypaisa' => 'Manual Easypaisa transfer — saved as Awaiting Verification.',
          ] as $pm => $desc): ?>
            <label style="border:1px solid rgba(19,13,10,0.15);padding:0.75rem;display:block;cursor:pointer;">
              <input type="radio" name="payment_method" value="<?= e($pm) ?>" <?= $pm === 'Cash on Delivery' ? 'checked' : '' ?>>
              <strong><?= e($pm) ?></strong>
              <div style="font-size:0.78rem;color:rgba(19,13,10,0.65);margin-top:0.2rem;"><?= e($desc) ?></div>
            </label>
          <?php endforeach; ?>
          <div style="border-top:1px solid rgba(19,13,10,0.1);padding-top:0.75rem;display:flex;justify-content:space-between;">
            <strong>Total Payable</strong><strong><?= e(format_pkr($cart['total'])) ?></strong>
          </div>
          <button type="submit" class="btn btn-primary">Place Order</button>
        </div>
      </form>
    <?php endif; ?>
  </div>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
