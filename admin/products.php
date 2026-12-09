<?php
declare(strict_types=1);
require_once __DIR__ . '/auth.php';
require_admin($pdo);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    require_csrf();
    $action = $_POST['action'] ?? '';
    if ($action === 'delete') {
        $stmt = $pdo->prepare('DELETE FROM products WHERE id = ?');
        $stmt->execute([(int)$_POST['id']]);
    } elseif ($action === 'create') {
        $name = trim($_POST['name'] ?? '');
        $slug = strtolower(preg_replace('/[^a-z0-9]+/', '-', $name)) . '-' . random_int(100, 999);
        $sku = 'HR-' . random_int(10000, 99999);
        $stmt = $pdo->prepare('INSERT INTO products (category_id, name, slug, brand, sku, price, stock, gender, short_description, description, featured, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)');
        $stmt->execute([
            (int)$_POST['category_id'],
            $name,
            $slug,
            trim($_POST['brand'] ?? 'House of Rashid'),
            $sku,
            (float)$_POST['price'],
            (int)$_POST['stock'],
            $_POST['gender'] ?? 'Unisex',
            trim($_POST['short_description'] ?? $name),
            trim($_POST['description'] ?? $name),
            isset($_POST['featured']) ? 1 : 0,
        ]);
        $pid = (int)$pdo->lastInsertId();
        $imgUrl = '/assets/images/perfume-noir.svg';
        if (!empty($_FILES['image']['name'])) {
            $uploaded = validate_uploaded_image($_FILES['image']);
            if ($uploaded) $imgUrl = $uploaded;
        }
        $imgStmt = $pdo->prepare('INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, 1, 1)');
        $imgStmt->execute([$pid, $imgUrl]);
    }
    header('Location: /admin/products.php');
    exit;
}

$categories = $pdo->query('SELECT * FROM categories ORDER BY display_order ASC')->fetchAll();
$products = hydrate_products($pdo, $pdo->query('SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id ORDER BY p.id DESC')->fetchAll());
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Manage Products — House of Rashid</title>
  <link rel="stylesheet" href="/assets/css/style.css">
</head>
<body>
<header class="site-header">
  <div class="container header-inner">
    <span class="brand-title">HOUSE OF RASHID · ADMIN</span>
    <nav class="main-nav">
      <a href="/admin/index.php">Overview</a>
      <a href="/admin/products.php" class="active">Products</a>
      <a href="/admin/orders.php">Orders</a>
      <a href="/admin/settings.php">Settings</a>
    </nav>
    <a href="/admin/logout.php" class="btn btn-gold" style="padding:0.45rem 0.9rem;">Sign Out</a>
  </div>
</header>
<div class="container section grid-2" style="align-items:start;">
  <form method="post" enctype="multipart/form-data" style="background:#fff;padding:1.5rem;border:1px solid rgba(19,13,10,0.1);display:grid;gap:0.85rem;">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="create">
    <h2>Add Product</h2>
    <input type="text" name="name" required placeholder="Product Name" class="form-input">
    <select name="category_id" class="form-select">
      <?php foreach ($categories as $c): ?><option value="<?= (int)$c['id'] ?>"><?= e($c['name']) ?></option><?php endforeach; ?>
    </select>
    <input type="text" name="brand" value="House of Rashid" class="form-input">
    <input type="number" name="price" required placeholder="Price PKR" class="form-input">
    <input type="number" name="stock" value="25" placeholder="Stock" class="form-input">
    <select name="gender" class="form-select"><option value="Men">Men</option><option value="Women">Women</option><option value="Unisex">Unisex</option></select>
    <input type="text" name="short_description" placeholder="Short Summary" class="form-input">
    <textarea name="description" rows="3" placeholder="Description" class="form-textarea"></textarea>
    <input type="file" name="image" accept="image/jpeg,image/png,image/webp">
    <label><input type="checkbox" name="featured" checked> Feature on Homepage</label>
    <button type="submit" class="btn btn-primary">Save Product</button>
  </form>
  <div style="background:#fff;padding:1.5rem;border:1px solid rgba(19,13,10,0.1);">
    <h2 style="margin-bottom:1rem;">Products (<?= count($products) ?>)</h2>
    <?php foreach ($products as $p): ?>
      <div style="padding:0.65rem 0;border-bottom:1px solid rgba(19,13,10,0.08);display:flex;justify-content:space-between;align-items:center;">
        <span><strong><?= e($p['name']) ?></strong> · <?= e(format_pkr($p['price'])) ?></span>
        <form method="post">
          <?= csrf_field() ?>
          <input type="hidden" name="action" value="delete">
          <input type="hidden" name="id" value="<?= (int)$p['id'] ?>">
          <button type="submit" class="btn btn-outline" style="padding:0.35rem 0.65rem;">Delete</button>
        </form>
      </div>
    <?php endforeach; ?>
  </div>
</div>
</body>
</html>
