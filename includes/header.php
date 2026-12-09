<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/app.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/security.php';
require_once __DIR__ . '/../includes/functions.php';

$settings = get_website_settings($pdo);
$cartSummary = get_cart_summary($pdo);
$wishlistIds = get_wishlist_ids($pdo);
$currentPage = basename($_SERVER['PHP_SELF'] ?? 'index.php');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="csrf-token" content="<?= e(csrf_token()) ?>">
  <title><?= e($pageTitle ?? ($settings['site_name'] ?? 'House of Rashid')) ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/css/style.css">
</head>
<body>
<header class="site-header">
  <div class="announcement-bar">
    <?= e($settings['announcement_text'] ?? 'Free Shipping Across Pakistan | Easy Returns Within 7 Days') ?>
  </div>
  <div class="container header-inner">
    <a href="/index.php" class="brand-mark">
      <svg viewBox="0 0 80 60" fill="none" aria-hidden="true" style="width:40px;height:32px;flex-shrink:0;">
        <path d="M17 12V46M12 12H22M12 46H22" stroke="#C49A59" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M11 35C8.5 31.5 11.5 27.5 18 27.5C26 27.5 33 26.5 38 21.5" stroke="#DFBA7C" stroke-width="3.3" stroke-linecap="round"/>
        <path d="M38 11V46M33 11H43M33 46H43" stroke="#C49A59" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M38 11.5H49.5C56.5 11.5 60 15.2 60 20.5C60 25.8 55.8 29 48.5 29H38.5M47 29C52.5 34.5 58 43 67.5 44.5" stroke="#C49A59" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span class="brand-title">HOUSE OF RASHID</span>
    </a>

    <nav class="main-nav" aria-label="Main navigation">
      <a href="/index.php" class="<?= $currentPage === 'index.php' ? 'active' : '' ?>">Home</a>
      <a href="/perfumes.php" class="<?= $currentPage === 'perfumes.php' ? 'active' : '' ?>">Perfumes</a>
      <a href="/watches.php" class="<?= $currentPage === 'watches.php' ? 'active' : '' ?>">Watches</a>
      <a href="/bags.php" class="<?= $currentPage === 'bags.php' ? 'active' : '' ?>">Bags</a>
      <a href="/about.php" class="<?= $currentPage === 'about.php' ? 'active' : '' ?>">About Us</a>
      <a href="/contact.php" class="<?= $currentPage === 'contact.php' ? 'active' : '' ?>">Contact</a>
    </nav>

    <div class="header-actions">
      <a href="/perfumes.php#search" class="icon-btn" aria-label="Search">Search</a>
      <a href="<?= !empty($_SESSION['user_id']) ? '/account/index.php' : '/login.php' ?>" class="icon-btn" aria-label="Account">Account</a>
      <a href="/account/wishlist.php" class="icon-btn" aria-label="Wishlist">
        Wishlist <span class="badge-count"><?= count($wishlistIds) ?></span>
      </a>
      <a href="/cart.php" class="icon-btn" aria-label="Shopping Cart">
        Bag <span id="header-cart-count" class="badge-count"><?= (int)$cartSummary['count'] ?></span>
      </a>
    </div>
  </div>
</header>
<main>
