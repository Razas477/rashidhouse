<?php
declare(strict_types=1);
require_once __DIR__ . '/includes/header.php';

$slug = trim($_GET['slug'] ?? '');
$stmt = $pdo->prepare('SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p JOIN categories c ON c.id = p.category_id WHERE p.slug = ? LIMIT 1');
$stmt->execute([$slug]);
$row = $stmt->fetch();

if (!$row) {
    echo '<div class="container section"><h1>Product not found</h1><a href="/index.php" class="btn btn-primary">Return Home</a></div>';
    require_once __DIR__ . '/includes/footer.php';
    exit;
}

[$product] = hydrate_products($pdo, [$row]);
$revStmt = $pdo->prepare('SELECT * FROM product_reviews WHERE product_id = ? AND is_approved = 1 ORDER BY id DESC');
$revStmt->execute([$product['id']]);
$reviews = $revStmt->fetchAll();

$relStmt = $pdo->prepare('SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id WHERE p.category_id = ? AND p.id != ? LIMIT 3');
$relStmt->execute([$product['category_id'], $product['id']]);
$related = hydrate_products($pdo, $relStmt->fetchAll());
?>
<section class="section">
  <div class="container grid-2" style="gap:2.5rem;align-items:start;">
    <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1rem;">
      <img src="<?= e($product['primary_image']) ?>" alt="<?= e($product['name']) ?>" style="width:100%;aspect-ratio:5/4;object-fit:cover;">
    </div>
    <div style="display:grid;gap:1.25rem;">
      <div>
        <div style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.15em;color:var(--hr-burgundy);"><?= e($product['category_name']) ?> · <?= e($product['brand']) ?></div>
        <h1 style="font-size:2.4rem;margin:0.35rem 0;"><?= e($product['name']) ?></h1>
        <div style="font-size:0.85rem;color:rgba(19,13,10,0.7);">★ <?= number_format((float)$product['rating_avg'], 1) ?> · (<?= (int)$product['review_count'] ?> reviews)</div>
      </div>
      <div style="display:flex;align-items:baseline;gap:0.75rem;">
        <span style="font-size:1.5rem;font-weight:700;"><?= e(format_pkr($product['price'])) ?></span>
        <?php if (!empty($product['old_price'])): ?>
          <span style="text-decoration:line-through;color:rgba(19,13,10,0.45);"><?= e(format_pkr($product['old_price'])) ?></span>
        <?php endif; ?>
      </div>
      <p style="color:rgba(19,13,10,0.8);"><?= e($product['description']) ?></p>
      <?php if (!empty($product['scent_notes'])): ?>
        <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:0.85rem;font-size:0.85rem;">
          <strong>Notes &amp; Specifications:</strong> <?= e($product['scent_notes']) ?>
        </div>
      <?php endif; ?>
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:center;">
        <input type="number" id="detail-qty" value="1" min="1" max="<?= max(1, (int)$product['stock']) ?>" class="form-input" style="width:90px;">
        <button type="button" class="btn btn-primary" data-add-cart="<?= (int)$product['id'] ?>">Add to Cart</button>
        <a href="/checkout.php" class="btn btn-dark">Proceed to Checkout</a>
      </div>
    </div>
  </div>

  <div class="container" style="margin-top:3.5rem;">
    <h2 style="font-size:1.75rem;margin-bottom:1.25rem;">Customer Reviews</h2>
    <?php foreach ($reviews as $r): ?>
      <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1rem;margin-bottom:0.75rem;">
        <strong><?= e($r['reviewer_name']) ?> (<?= e($r['reviewer_city']) ?>)</strong> · <?= (int)$r['rating'] ?>/5
        <p style="margin-top:0.35rem;font-size:0.9rem;"><?= e($r['comment']) ?></p>
      </div>
    <?php endforeach; ?>
    <form method="post" action="/products/review.php" style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1.25rem;margin-top:1rem;display:grid;gap:0.75rem;">
      <?= csrf_field() ?>
      <input type="hidden" name="product_id" value="<?= (int)$product['id'] ?>">
      <input type="hidden" name="slug" value="<?= e($product['slug']) ?>">
      <h3 style="font-size:1.2rem;">Write a Review</h3>
      <input type="text" name="reviewer_name" required placeholder="Your Name" class="form-input">
      <input type="text" name="reviewer_city" placeholder="City" class="form-input">
      <select name="rating" class="form-select">
        <option value="5">5 Stars</option><option value="4">4 Stars</option><option value="3">3 Stars</option>
      </select>
      <textarea name="comment" required rows="3" placeholder="Share your review..." class="form-textarea"></textarea>
      <button type="submit" class="btn btn-primary" style="justify-self:start;">Submit Review</button>
    </form>
  </div>

  <?php if (!empty($related)): ?>
  <div class="container" style="margin-top:3.5rem;">
    <h2 style="font-size:1.75rem;margin-bottom:1.25rem;">Related Creations</h2>
    <div class="grid-3">
      <?php foreach ($related as $product): ?>
        <?php include __DIR__ . '/includes/product-card.php'; ?>
      <?php endforeach; ?>
    </div>
  </div>
  <?php endif; ?>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
