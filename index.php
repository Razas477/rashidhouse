<?php
declare(strict_types=1);
$pageTitle = 'House of Rashid — Luxury Perfumes, Watches & Bags';
require_once __DIR__ . '/includes/header.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'newsletter') {
    require_csrf();
    $email = filter_var(trim($_POST['email'] ?? ''), FILTER_VALIDATE_EMAIL);
    if ($email) {
        $stmt = $pdo->prepare('INSERT IGNORE INTO newsletter_subscribers (email) VALUES (?)');
        $stmt->execute([$email]);
        $newsletterMsg = 'Subscribed to House of Rashid dispatches.';
    }
}

$bestSellers = hydrate_products(
    $pdo,
    $pdo->query('SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id WHERE p.is_best_seller = 1 ORDER BY p.id ASC LIMIT 5')->fetchAll()
);
$featured = hydrate_products(
    $pdo,
    $pdo->query('SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p JOIN categories c ON c.id = p.category_id WHERE p.featured = 1 ORDER BY p.id ASC')->fetchAll()
);
$reviews = $pdo->query('SELECT r.*, p.name AS product_name FROM product_reviews r JOIN products p ON p.id = r.product_id WHERE r.is_approved = 1 ORDER BY r.id DESC LIMIT 4')->fetchAll();
?>
<section class="hero-section">
  <img src="/assets/images/showcase-hero.jpg" alt="House of Rashid Luxury Fragrance Campaign" class="hero-bg">
  <div class="hero-scrim"></div>
  <div class="container hero-content">
    <p style="font-size:0.75rem;letter-spacing:0.22em;text-transform:uppercase;color:var(--hr-gold);margin-bottom:0.85rem;">House of Rashid · Signature Atelier</p>
    <h1 style="font-size:clamp(2.3rem,4.5vw,3.75rem);line-height:1.08;margin-bottom:1rem;"><?= e($settings['hero_headline'] ?? 'Discover the Art of Fragrance') ?></h1>
    <p style="font-size:1.05rem;color:rgba(247,240,230,0.85);margin-bottom:1.75rem;"><?= e($settings['hero_subtitle'] ?? 'Premium Perfumes. Timeless Elegance.') ?></p>
    <div style="display:flex;gap:1rem;flex-wrap:wrap;">
      <a href="/perfumes.php" class="btn btn-gold">Explore Perfumes</a>
      <a href="/watches.php" class="btn btn-outline" style="color:var(--hr-cream);border-color:rgba(247,240,230,0.45);">Discover Our Collection</a>
    </div>
  </div>
</section>

<section style="background:var(--hr-obsidian);color:var(--hr-cream);padding:3.5rem 0;border-bottom:1px solid rgba(196,154,89,0.2);">
  <div class="container">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:1rem;flex-wrap:wrap;margin-bottom:1.75rem;">
      <div>
        <p style="font-size:0.75rem;letter-spacing:0.2em;text-transform:uppercase;color:var(--hr-gold);">Signature Campaign Filmstrip</p>
        <h2 style="font-size:1.9rem;">An Evening at House of Rashid</h2>
      </div>
      <a href="/product.php?slug=deep-ember" class="btn btn-gold">Shop Deep Ember</a>
    </div>
    <div class="grid-2" style="align-items:stretch;">
      <div class="cinema-frame" style="position:relative;aspect-ratio:16/9;overflow:hidden;border:1px solid rgba(196,154,89,0.3);">
        <img id="cinema-active-image" src="/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.15_PM__1__cff3bc6e.jpeg" alt="Campaign Filmstrip" style="width:100%;height:100%;object-fit:cover;">
        <div style="position:absolute;inset:0;background:linear-gradient(to top,rgba(19,13,10,0.9),transparent);display:flex;flex-direction:column;justify-content:flex-end;padding:1.5rem;">
          <div id="cinema-chapter" style="font-size:0.75rem;letter-spacing:0.18em;text-transform:uppercase;color:var(--hr-gold);">01. The Arrival</div>
          <p id="cinema-caption" style="font-size:0.95rem;margin-top:0.25rem;">A stylish gentleman and lady step into the marble-arched House of Rashid salon.</p>
        </div>
      </div>
      <div style="display:grid;gap:0.6rem;">
        <?php foreach (['01. The Arrival', '02. The Ritual', '03. The Flacon', '04. The Presence', '05. House of Rashid'] as $i => $ch): ?>
          <button type="button" data-scene-btn="<?= $i ?>" style="text-align:left;padding:0.85rem 1rem;background:#1B1310;color:var(--hr-cream);border:1px solid rgba(196,154,89,0.2);cursor:pointer;">
            <strong style="color:var(--hr-gold);font-size:0.78rem;letter-spacing:0.12em;text-transform:uppercase;"><?= e($ch) ?></strong>
          </button>
        <?php endforeach; ?>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:2rem;">
      <div>
        <p style="font-size:0.75rem;letter-spacing:0.18em;text-transform:uppercase;color:var(--hr-burgundy);">Curated Signatures · Left-to-Right Runway</p>
        <h2 style="font-size:2rem;">Our Best Sellers</h2>
      </div>
      <a href="/perfumes.php" style="font-size:0.8rem;font-weight:600;color:var(--hr-burgundy);">View Full Collection →</a>
    </div>
    <div class="product-ltr-viewport">
      <div class="product-ltr-track">
        <?php foreach (array_merge($bestSellers, $bestSellers) as $product): ?>
          <div style="width:252px;flex-shrink:0;">
            <?php include __DIR__ . '/includes/product-card.php'; ?>
          </div>
        <?php endforeach; ?>
      </div>
    </div>
  </div>
</section>

<section class="section" style="padding-top:0;">
  <div class="container grid-3">
    <a href="/perfumes.php" style="position:relative;height:280px;background:#130D0A;overflow:hidden;display:flex;align-items:flex-end;padding:1.5rem;color:#F7F0E6;">
      <img src="/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.15_PM_0f10c382.jpeg" alt="Perfumes" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.72;">
      <div style="position:relative;z-index:2;">
        <p style="font-size:0.72rem;letter-spacing:0.15em;text-transform:uppercase;color:var(--hr-gold);">Extrait de Parfum</p>
        <h3 style="font-size:1.5rem;">Perfumes</h3>
      </div>
    </a>
    <a href="/watches.php" style="position:relative;height:280px;background:#130D0A;overflow:hidden;display:flex;align-items:flex-end;padding:1.5rem;color:#F7F0E6;">
      <img src="/assets/images/showcase-watch-banner.jpg" alt="Watches" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.78;">
      <div style="position:relative;z-index:2;">
        <p style="font-size:0.72rem;letter-spacing:0.15em;text-transform:uppercase;color:var(--hr-gold);">Precision Horology</p>
        <h3 style="font-size:1.5rem;">Timeless Watches</h3>
      </div>
    </a>
    <a href="/bags.php" style="position:relative;height:280px;background:#130D0A;overflow:hidden;display:flex;align-items:flex-end;padding:1.5rem;color:#F7F0E6;">
      <img src="/assets/images/showcase-bag-banner.jpg" alt="Bags" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.78;">
      <div style="position:relative;z-index:2;">
        <p style="font-size:0.72rem;letter-spacing:0.15em;text-transform:uppercase;color:var(--hr-gold);">Artisan Calfskin</p>
        <h3 style="font-size:1.5rem;">Elegant Bags</h3>
      </div>
    </a>
  </div>
</section>

<section class="section" style="background:rgba(255,255,255,0.65);border-top:1px solid rgba(19,13,10,0.08);border-bottom:1px solid rgba(19,13,10,0.08);">
  <div class="container grid-2" style="align-items:stretch;">
    <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:2.25rem;display:flex;flex-direction:column;justify-content:space-between;gap:1.5rem;">
      <div>
        <p style="font-size:0.75rem;letter-spacing:0.18em;text-transform:uppercase;color:var(--hr-burgundy);">Our Story</p>
        <h2 style="font-size:1.9rem;margin:0.5rem 0 1rem;">A Legacy of Luxury Since Day One</h2>
        <p style="font-size:0.92rem;color:rgba(19,13,10,0.75);">At House of Rashid, we believe in more than crafting fine goods — we cultivate a lifestyle of elegance, heritage oils, and quiet confidence.</p>
      </div>
      <div><a href="/about.php" class="btn btn-primary">Learn More</a></div>
    </div>
    <div style="background:#fff;border:1px solid rgba(19,13,10,0.1);padding:2.25rem;">
      <p style="font-size:0.75rem;letter-spacing:0.18em;text-transform:uppercase;color:var(--hr-burgundy);">Patron Reflections</p>
      <h2 style="font-size:1.9rem;margin:0.5rem 0 1.25rem;">What Our Customers Say</h2>
      <?php foreach (array_slice($reviews, 0, 2) as $rev): ?>
        <div style="padding:0.85rem 0;border-bottom:1px solid rgba(19,13,10,0.1);">
          <div style="color:var(--hr-gold);font-size:0.85rem;"><?= str_repeat('★', (int)$rev['rating']) ?></div>
          <p style="font-size:0.88rem;font-style:italic;margin:0.35rem 0;">“<?= e($rev['comment']) ?>”</p>
          <div style="font-size:0.78rem;font-weight:600;"><?= e($rev['reviewer_name']) ?> · <?= e($rev['reviewer_city']) ?></div>
        </div>
      <?php endforeach; ?>
      <?php if (!empty($newsletterMsg)): ?>
        <p style="margin-top:1rem;font-size:0.82rem;color:var(--hr-burgundy);font-weight:600;"><?= e($newsletterMsg) ?></p>
      <?php endif; ?>
    </div>
  </div>
</section>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
