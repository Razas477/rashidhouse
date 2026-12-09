<?php
declare(strict_types=1);
$pageTitle = 'Perfume Collection — House of Rashid';
require_once __DIR__ . '/includes/header.php';

$gender = trim($_GET['gender'] ?? '');
$family = trim($_GET['family'] ?? '');
$brand = trim($_GET['brand'] ?? '');
$price = trim($_GET['price'] ?? '');
$sort = trim($_GET['sort'] ?? 'popular');
$search = trim($_GET['q'] ?? '');

$where = ["c.slug = 'perfumes'"];
$params = [];
if ($gender !== '') { $where[] = 'p.gender = ?'; $params[] = $gender; }
if ($family !== '') { $where[] = 'p.fragrance_family = ?'; $params[] = $family; }
if ($brand !== '') { $where[] = 'p.brand = ?'; $params[] = $brand; }
if ($search !== '') { $where[] = '(p.name LIKE ? OR p.scent_notes LIKE ?)'; $params[] = "%$search%"; $params[] = "%$search%"; }
if ($price === 'low') { $where[] = 'p.price <= 20000'; }
if ($price === 'high') { $where[] = 'p.price > 20000'; }

$order = match ($sort) {
    'newest' => 'p.is_new_arrival DESC, p.id DESC',
    'price_asc' => 'p.price ASC',
    'price_desc' => 'p.price DESC',
    default => 'p.is_best_seller DESC, p.review_count DESC',
};

$stmt = $pdo->prepare("SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id WHERE " . implode(' AND ', $where) . " ORDER BY $order");
$stmt->execute($params);
$products = hydrate_products($pdo, $stmt->fetchAll());
?>
<section style="background:var(--hr-obsidian);color:var(--hr-cream);padding:3.5rem 0;">
  <div class="container">
    <p style="font-size:0.75rem;letter-spacing:0.2em;text-transform:uppercase;color:var(--hr-gold);">Home · Perfumes</p>
    <h1 style="font-size:2.75rem;margin:0.35rem 0;">Perfume Collection</h1>
    <p style="color:rgba(247,240,230,0.8);">Men's, Women's &amp; Unisex Extraits crafted around Woody, Fresh, Floral, Oriental, Amber &amp; Citrus notes.</p>
  </div>
</section>

<section class="section" id="search">
  <div class="container">
    <form method="get" style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:1.25rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.75rem;margin-bottom:2rem;">
      <input type="text" name="q" value="<?= e($search) ?>" placeholder="Search fragrance..." class="form-input">
      <select name="gender" class="form-select">
        <option value="">All Genders</option>
        <?php foreach (['Men', 'Women', 'Unisex'] as $g): ?>
          <option value="<?= $g ?>" <?= $gender === $g ? 'selected' : '' ?>><?= $g ?></option>
        <?php endforeach; ?>
      </select>
      <select name="family" class="form-select">
        <option value="">All Families</option>
        <?php foreach (['Woody', 'Fresh', 'Floral', 'Oriental', 'Amber', 'Citrus'] as $f): ?>
          <option value="<?= $f ?>" <?= $family === $f ? 'selected' : '' ?>><?= $f ?></option>
        <?php endforeach; ?>
      </select>
      <select name="price" class="form-select">
        <option value="">All Prices</option>
        <option value="low" <?= $price === 'low' ? 'selected' : '' ?>>Under Rs. 20,000</option>
        <option value="high" <?= $price === 'high' ? 'selected' : '' ?>>Rs. 20,000+</option>
      </select>
      <select name="sort" class="form-select">
        <option value="popular" <?= $sort === 'popular' ? 'selected' : '' ?>>Popularity</option>
        <option value="newest" <?= $sort === 'newest' ? 'selected' : '' ?>>Newest</option>
        <option value="price_asc" <?= $sort === 'price_asc' ? 'selected' : '' ?>>Price: Low to High</option>
        <option value="price_desc" <?= $sort === 'price_desc' ? 'selected' : '' ?>>Price: High to Low</option>
      </select>
      <button type="submit" class="btn btn-primary">Filter</button>
    </form>

    <div class="grid-3">
      <?php foreach ($products as $product): ?>
        <?php include __DIR__ . '/includes/product-card.php'; ?>
      <?php endforeach; ?>
    </div>
  </div>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
