<?php
declare(strict_types=1);
$pageTitle = 'Shopping Bag — House of Rashid';
require_once __DIR__ . '/includes/header.php';
$cart = get_cart_summary($pdo);
?>
<section class="section">
  <div class="container">
    <h1 style="font-size:2.3rem;margin-bottom:1.5rem;">Your Shopping Bag</h1>
    <?php if (empty($cart['items'])): ?>
      <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:2.5rem;text-align:center;">
        <p style="margin-bottom:1rem;">Your bag is currently empty.</p>
        <a href="/perfumes.php" class="btn btn-primary">Continue Shopping</a>
      </div>
    <?php else: ?>
      <div class="grid-2" style="align-items:start;">
        <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);">
          <?php foreach ($cart['items'] as $item): ?>
            <div style="padding:1rem;border-bottom:1px solid rgba(19,13,10,0.1);display:flex;justify-content:space-between;align-items:center;gap:1rem;">
              <div>
                <strong><?= e($item['name']) ?></strong>
                <div style="font-size:0.82rem;color:rgba(19,13,10,0.65);"><?= e(format_pkr($item['price'])) ?></div>
              </div>
              <form method="post" action="/cart/update.php" style="display:flex;gap:0.4rem;align-items:center;">
                <?= csrf_field() ?>
                <input type="hidden" name="cart_item_id" value="<?= (int)$item['id'] ?>">
                <input type="number" name="quantity" value="<?= (int)$item['quantity'] ?>" min="1" max="<?= max(1, (int)$item['stock']) ?>" class="form-input" style="width:72px;">
                <button type="submit" class="btn btn-outline" style="padding:0.45rem 0.75rem;">Update</button>
              </form>
              <form method="post" action="/cart/remove.php">
                <?= csrf_field() ?>
                <input type="hidden" name="cart_item_id" value="<?= (int)$item['id'] ?>">
                <button type="submit" class="btn btn-outline" style="padding:0.45rem 0.75rem;">Remove</button>
              </form>
            </div>
          <?php endforeach; ?>
        </div>
        <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1.5rem;display:grid;gap:0.9rem;">
          <h2 style="font-size:1.4rem;">Order Summary</h2>
          <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><strong><?= e(format_pkr($cart['subtotal'])) ?></strong></div>
          <div style="display:flex;justify-content:space-between;"><span>Shipping</span><strong><?= $cart['shipping_fee'] == 0 ? 'Free' : e(format_pkr($cart['shipping_fee'])) ?></strong></div>
          <div style="display:flex;justify-content:space-between;border-top:1px solid rgba(19,13,10,0.1);padding-top:0.75rem;"><span>Total</span><strong><?= e(format_pkr($cart['total'])) ?></strong></div>
          <a href="/checkout.php" class="btn btn-primary">Proceed to Checkout</a>
          <a href="/perfumes.php" class="btn btn-outline">Continue Shopping</a>
        </div>
      </div>
    <?php endif; ?>
  </div>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
