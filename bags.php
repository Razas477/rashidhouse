<?php
declare(strict_types=1);
$pageTitle = 'Bags Collection — House of Rashid';
require_once __DIR__ . '/includes/header.php';

$bagType = trim($_GET['bag_type'] ?? '');
$color = trim($_GET['color'] ?? '');
$price = trim($_GET['price'] ?? '');

$where = ["c.slug = 'bags'"];
$params = [];
if ($bagType !== '') { $where[] = 'p.bag_type = ?'; $params[] = $bagType; }
if ($color !== '') { $where[] = 'p.color = ?'; $params[] = $color; }
if ($price === 'low') { $where[] = 'p.price <= 23000'; }
if ($price === 'high') { $where[] = 'p.price > 23000'; }

$stmt = $pdo->prepare("SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id WHERE " . implode(' AND ', $where) . " ORDER BY p.id ASC");
$stmt->execute($params);
$products = hydrate_products($pdo, $stmt->fetchAll());
?>
<section style="background:var(--hr-obsidian);color:var(--hr-cream);padding:3.5rem 0;">
  <div class="container">
    <p style="font-size:0.75rem;letter-spacing:0.2em;text-transform:uppercase;color:var(--hr-gold);">Home · Bags</p>
    <h1 style="font-size:2.75rem;margin:0.35rem 0;">Bags Collection</h1>
    <p style="color:rgba(247,240,230,0.8);">Handbags, Tote Bags, Shoulder Bags &amp; Evening Clutches.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <form method="get" style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1.25rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.75rem;margin-bottom:2rem;">
      <select name="bag_type" class="form-select">
        <option value="">All Categories</option>
        <?php foreach (['Handbags', 'Tote Bags', 'Shoulder Bags', 'Clutches'] as $bt): ?>
          <option value="<?= $bt ?>" <?= $bagType === $bt ? 'selected' : '' ?>><?= $bt ?></option>
        <?php endforeach; ?>
      </select>
      <select name="color" class="form-select">
        <option value="">All Colors</option>
        <?php foreach (['Burgundy', 'Cognac', 'Espresso', 'Taupe'] as $c): ?>
          <option value="<?= $c ?>" <?= $color === $c ? 'selected' : '' ?>><?= $c ?></option>
        <?php endforeach; ?>
      </select>
      <select name="price" class="form-select">
        <option value="">All Prices</option>
        <option value="low" <?= $price === 'low' ? 'selected' : '' ?>>Under Rs. 23,000</option>
        <option value="high" <?= $price === 'high' ? 'selected' : '' ?>>Rs. 23,000+</option>
      </select>
      <button type="submit" class="btn btn-primary">Filter Bags</button>
    </form>

    <div class="grid-3">
      <?php foreach ($products as $product): ?>
        <?php include __DIR__ . '/includes/product-card.php'; ?>
      <?php endforeach; ?>
    </div>
  </div>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
