<?php
declare(strict_types=1);
$pageTitle = 'Watches Collection — House of Rashid';
require_once __DIR__ . '/includes/header.php';

$gender = trim($_GET['gender'] ?? '');
$style = trim($_GET['style'] ?? '');
$brand = trim($_GET['brand'] ?? '');
$price = trim($_GET['price'] ?? '');

$where = ["c.slug = 'watches'"];
$params = [];
if ($gender !== '') { $where[] = 'p.gender = ?'; $params[] = $gender; }
if ($style !== '') { $where[] = 'p.watch_style = ?'; $params[] = $style; }
if ($brand !== '') { $where[] = 'p.brand = ?'; $params[] = $brand; }
if ($price === 'mid') { $where[] = 'p.price <= 65000'; }
if ($price === 'high') { $where[] = 'p.price > 65000'; }

$stmt = $pdo->prepare("SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id WHERE " . implode(' AND ', $where) . " ORDER BY p.id ASC");
$stmt->execute($params);
$products = hydrate_products($pdo, $stmt->fetchAll());
?>
<section style="background:var(--hr-obsidian);color:var(--hr-cream);padding:3.5rem 0;">
  <div class="container">
    <p style="font-size:0.75rem;letter-spacing:0.2em;text-transform:uppercase;color:var(--hr-gold);">Home · Watches</p>
    <h1 style="font-size:2.75rem;margin:0.35rem 0;">Watches Collection</h1>
    <p style="color:rgba(247,240,230,0.8);">Men's, Women's, Premium &amp; Casual Timepieces.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <form method="get" style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1.25rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.75rem;margin-bottom:2rem;">
      <select name="gender" class="form-select">
        <option value="">All Genders</option>
        <?php foreach (['Men', 'Women', 'Unisex'] as $g): ?>
          <option value="<?= $g ?>" <?= $gender === $g ? 'selected' : '' ?>><?= $g ?></option>
        <?php endforeach; ?>
      </select>
      <select name="style" class="form-select">
        <option value="">All Styles</option>
        <?php foreach (['Chronograph', 'Automatic', 'Dress', 'Minimalist'] as $s): ?>
          <option value="<?= $s ?>" <?= $style === $s ? 'selected' : '' ?>><?= $s ?></option>
        <?php endforeach; ?>
      </select>
      <select name="price" class="form-select">
        <option value="">All Prices</option>
        <option value="mid" <?= $price === 'mid' ? 'selected' : '' ?>>Under Rs. 65,000</option>
        <option value="high" <?= $price === 'high' ? 'selected' : '' ?>>Rs. 65,000+</option>
      </select>
      <button type="submit" class="btn btn-primary">Apply Filters</button>
    </form>

    <div class="grid-3">
      <?php foreach ($products as $product): ?>
        <?php include __DIR__ . '/includes/product-card.php'; ?>
      <?php endforeach; ?>
    </div>
  </div>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
