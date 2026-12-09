<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/app.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/security.php';
require_once __DIR__ . '/../includes/functions.php';

require_csrf();
$cart = get_cart_summary($pdo);
if (empty($cart['items'])) {
    header('Location: /cart.php');
    exit;
}

$fullName = trim($_POST['full_name'] ?? '');
$phone = trim($_POST['phone'] ?? '');
$email = trim($_POST['email'] ?? '');
$address = trim($_POST['address'] ?? '');
$city = trim($_POST['city'] ?? '');
$province = trim($_POST['province'] ?? '');
$paymentMethod = $_POST['payment_method'] ?? 'Cash on Delivery';

if (!in_array($paymentMethod, ['Cash on Delivery', 'Bank Transfer', 'JazzCash', 'Easypaisa'], true)) {
    $paymentMethod = 'Cash on Delivery';
}
$paymentStatus = $paymentMethod === 'Cash on Delivery' ? 'Pending' : 'Awaiting Verification';
$orderNumber = 'HR-' . date('Y') . '-' . random_int(1000, 9999);

$pdo->beginTransaction();
try {
    $stmt = $pdo->prepare('INSERT INTO orders (order_number, user_id, full_name, phone, email, address, city, province, payment_method, payment_status, order_status, subtotal, shipping_fee, total_amount) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, "Order Placed", ?, ?, ?)');
    $stmt->execute([
        $orderNumber,
        $_SESSION['user_id'] ?? null,
        $fullName,
        $phone,
        $email,
        $address,
        $city,
        $province,
        $paymentMethod,
        $paymentStatus,
        $cart['subtotal'],
        $cart['shipping_fee'],
        $cart['total'],
    ]);
    $orderId = (int)$pdo->lastInsertId();

    $itemStmt = $pdo->prepare('INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total) VALUES (?, ?, ?, ?, ?, ?)');
    $stockStmt = $pdo->prepare('UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?');

    foreach ($cart['items'] as $item) {
        $lineTotal = ((float)$item['price']) * ((int)$item['quantity']);
        $itemStmt->execute([$orderId, $item['product_id'], $item['name'], $item['price'], $item['quantity'], $lineTotal]);
        $stockStmt->execute([$item['quantity'], $item['product_id']]);
    }

    $del = $pdo->prepare('DELETE FROM cart_items WHERE session_id = ?');
    $del->execute([session_id()]);
    $pdo->commit();
    $_SESSION['last_order_number'] = $orderNumber;
    header('Location: /checkout/confirmation.php?order=' . urlencode($orderNumber));
    exit;
} catch (Throwable $e) {
    $pdo->rollBack();
    http_response_code(500);
    exit('Unable to process order.');
}
