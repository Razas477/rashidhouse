<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/app.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/security.php';

require_csrf();
$productId = (int)($_POST['product_id'] ?? 0);
$slug = trim($_POST['slug'] ?? '');
$name = trim($_POST['reviewer_name'] ?? '');
$city = trim($_POST['reviewer_city'] ?? 'Pakistan');
$rating = max(1, min(5, (int)($_POST['rating'] ?? 5)));
$comment = trim($_POST['comment'] ?? '');

if ($productId > 0 && $name !== '' && $comment !== '') {
    $stmt = $pdo->prepare('INSERT INTO product_reviews (product_id, user_id, reviewer_name, reviewer_city, rating, comment, is_approved) VALUES (?, ?, ?, ?, ?, ?, 1)');
    $stmt->execute([$productId, $_SESSION['user_id'] ?? null, $name, $city, $rating, $comment]);

    $stats = $pdo->prepare('SELECT AVG(rating) AS avg_rating, COUNT(*) AS cnt FROM product_reviews WHERE product_id = ? AND is_approved = 1');
    $stats->execute([$productId]);
    $row = $stats->fetch();
    $upd = $pdo->prepare('UPDATE products SET rating_avg = ?, review_count = ? WHERE id = ?');
    $upd->execute([round((float)($row['avg_rating'] ?? 5), 2), (int)($row['cnt'] ?? 0), $productId]);
}
header('Location: /product.php?slug=' . urlencode($slug));
exit;
