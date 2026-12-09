<?php
/** @var array $product */
/** @var array $wishlistIds */
$isWished = in_array((int)$product['id'], $wishlistIds ?? [], true);
?>
<article class="product-card">
  <div class="product-thumb">
    <a href="/product.php?slug=<?= urlencode($product['slug']) ?>">
      <img src="<?= e($product['primary_image']) ?>" alt="<?= e($product['name']) ?>" loading="lazy">
    </a>
    <?php if ((int)$product['discount_percent'] > 0): ?>
      <span class="discount-tag">-<?= (int)$product['discount_percent'] ?>%</span>
    <?php endif; ?>
    <button type="button" class="wishlist-btn" data-wishlist-toggle="<?= (int)$product['id'] ?>" aria-label="Toggle wishlist">
      <?= $isWished ? '♥' : '♡' ?>
    </button>
  </div>
  <div class="product-body">
    <div>
      <div style="font-size:0.72rem;color:rgba(19,13,10,0.6);">
        <?= e($product['category_name'] ?? 'Collection') ?> · <?= e($product['gender']) ?>
      </div>
      <a href="/product.php?slug=<?= urlencode($product['slug']) ?>">
        <h3 style="font-size:1rem;font-weight:600;margin-top:0.2rem;"><?= e($product['name']) ?></h3>
      </a>
      <div style="font-size:0.75rem;color:rgba(19,13,10,0.7);margin-top:0.25rem;">
        ★ <?= number_format((float)$product['rating_avg'], 1) ?> · (<?= (int)$product['review_count'] ?>)
      </div>
    </div>
    <div>
      <div style="display:flex;align-items:baseline;gap:0.5rem;margin-bottom:0.75rem;">
        <span style="font-weight:700;font-size:0.95rem;"><?= e(format_pkr($product['price'])) ?></span>
        <?php if (!empty($product['old_price']) && (float)$product['old_price'] > (float)$product['price']): ?>
          <span style="font-size:0.78rem;text-decoration:line-through;color:rgba(19,13,10,0.45);"><?= e(format_pkr($product['old_price'])) ?></span>
        <?php endif; ?>
      </div>
      <button type="button" class="btn btn-dark" style="width:100%;" data-add-cart="<?= (int)$product['id'] ?>">
        <?= (int)$product['stock'] > 0 ? 'Add to Cart' : 'Out of Stock' ?>
      </button>
    </div>
  </div>
</article>
