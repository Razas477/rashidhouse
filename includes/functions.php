<?php
declare(strict_types=1);

function format_pkr(float|int|string $amount): string
{
    return 'Rs. ' . number_format((float)$amount, 0, '.', ',');
}

function get_website_settings(PDO $pdo): array
{
    static $cache = null;
    if ($cache !== null) {
        return $cache;
    }
    $rows = $pdo->query('SELECT setting_key, setting_value FROM website_settings')->fetchAll();
    $cache = [];
    foreach ($rows as $r) {
        $cache[$r['setting_key']] = $r['setting_value'];
    }
    return $cache;
}

function hydrate_products(PDO $pdo, array $products): array
{
    $stmt = $pdo->prepare('SELECT image_url, is_primary FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC');
    foreach ($products as &$p) {
        $stmt->execute([$p['id']]);
        $imgs = $stmt->fetchAll();
        $p['images'] = $imgs;
        $p['primary_image'] = $imgs[0]['image_url'] ?? '/assets/images/perfume-noir.svg';
    }
    return $products;
}

function get_cart_summary(PDO $pdo): array
{
    $sid = session_id();
    $uid = $_SESSION['user_id'] ?? null;
    if ($uid) {
        $stmt = $pdo->prepare('SELECT ci.id, ci.product_id, ci.quantity, p.name, p.slug, p.price, p.stock, c.name AS category_name, (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS image_url FROM cart_items ci JOIN products p ON p.id = ci.product_id JOIN categories c ON c.id = p.category_id WHERE ci.user_id = ? OR ci.session_id = ?');
        $stmt->execute([$uid, $sid]);
    } else {
        $stmt = $pdo->prepare('SELECT ci.id, ci.product_id, ci.quantity, p.name, p.slug, p.price, p.stock, c.name AS category_name, (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS image_url FROM cart_items ci JOIN products p ON p.id = ci.product_id JOIN categories c ON c.id = p.category_id WHERE ci.session_id = ?');
        $stmt->execute([$sid]);
    }
    $items = $stmt->fetchAll();
    $subtotal = 0;
    $count = 0;
    foreach ($items as $it) {
        $subtotal += ((float)$it['price']) * ((int)$it['quantity']);
        $count += (int)$it['quantity'];
    }
    $settings = get_website_settings($pdo);
    $shipping = $count > 0 ? (float)($settings['shipping_fee_pkr'] ?? 0) : 0;
    return [
        'items' => $items,
        'subtotal' => $subtotal,
        'shipping_fee' => $shipping,
        'total' => $subtotal + $shipping,
        'count' => $count,
    ];
}

function get_wishlist_ids(PDO $pdo): array
{
    $sid = session_id();
    $uid = $_SESSION['user_id'] ?? null;
    if ($uid) {
        $stmt = $pdo->prepare('SELECT DISTINCT product_id FROM wishlist WHERE user_id = ? OR session_id = ?');
        $stmt->execute([$uid, $sid]);
    } else {
        $stmt = $pdo->prepare('SELECT DISTINCT product_id FROM wishlist WHERE session_id = ?');
        $stmt->execute([$sid]);
    }
    return array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
}
