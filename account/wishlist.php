<?php
declare(strict_types=1);
$pageTitle = 'My Wishlist — House of Rashid';
require_once __DIR__ . '/../includes/header.php';

$sid = session_id();
$uid = $_SESSION['user_id'] ?? null;
if ($uid) {
    $stmt = $pdo->prepare('SELECT DISTINCT p.*, c.name AS category_name FROM wishlist w JOIN products p ON p.id = w.product_id JOIN categories c ON c.id = p.category_id WHERE w.user_id = ? OR w.session_id = ?');
    $stmt->execute([$uid, $sid]);
} else {
    $stmt = $pdo->prepare('SELECT DISTINCT p.*, c.name AS category_name FROM wishlist w JOIN products p ON p.id = w.product_id JOIN categories c ON c.id = p.category_id WHERE w.session_id = ?');
    $stmt->execute([$sid]);
}
$products = hydrate_products($pdo, $stmt->fetchAll());
?>
<section class="section">
  <div class="container">
    <h1 style="font-size:2.3rem;margin-bottom:1.5rem;">My Wishlist</h1>
    <?php if (empty($products)): ?>
      <p>Your wishlist is empty. <a href="/perfumes.php" style="color:var(--hr-burgundy);font-weight:600;">Explore Perfumes</a></p>
    <?php else: ?>
      <div class="grid-3">
        <?php foreach ($products as $product): ?>
          <?php include __DIR__ . '/../includes/product-card.php'; ?>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>
  </div>
</section>
<?php require_once __DIR__ . '/../includes/footer.php'; ?>
