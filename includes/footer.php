</main>
<footer class="site-footer">
  <div class="container grid-3" style="gap:2.5rem;">
    <div>
      <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:0.75rem;">
        <svg viewBox="0 0 80 60" fill="none" aria-hidden="true" style="width:48px;height:38px;flex-shrink:0;">
          <path d="M17 12V46M12 12H22M12 46H22" stroke="#C49A59" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M11 35C8.5 31.5 11.5 27.5 18 27.5C26 27.5 33 26.5 38 21.5" stroke="#DFBA7C" stroke-width="3.3" stroke-linecap="round"/>
          <path d="M38 11V46M33 11H43M33 46H43" stroke="#C49A59" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M38 11.5H49.5C56.5 11.5 60 15.2 60 20.5C60 25.8 55.8 29 48.5 29H38.5M47 29C52.5 34.5 58 43 67.5 44.5" stroke="#C49A59" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <div class="brand-title">HOUSE OF RASHID</div>
      </div>
      <p style="font-size:0.875rem;color:rgba(247,240,230,0.72);">
        Fine extrait fragrances, precision timepieces, and artisan leather goods across Pakistan.
      </p>
    </div>
    <div>
      <h3 style="color:var(--hr-gold);font-size:0.85rem;letter-spacing:0.16em;text-transform:uppercase;margin-bottom:0.85rem;">Quick Links</h3>
      <div style="display:grid;gap:0.45rem;font-size:0.875rem;">
        <a href="/perfumes.php">Perfumes</a>
        <a href="/watches.php">Watches</a>
        <a href="/bags.php">Bags</a>
        <a href="/track-order.php">Track Order</a>
        <a href="/admin/index.php">Admin Portal</a>
      </div>
    </div>
    <div>
      <h3 style="color:var(--hr-gold);font-size:0.85rem;letter-spacing:0.16em;text-transform:uppercase;margin-bottom:0.85rem;">Newsletter</h3>
      <form method="post" action="/index.php" style="display:flex;gap:0.5rem;">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="newsletter">
        <input type="email" name="email" required placeholder="Your email address" class="form-input" style="background:#1D1511;color:#F7F0E6;border-color:rgba(196,154,89,0.35);">
        <button type="submit" class="btn btn-gold">Subscribe</button>
      </form>
    </div>
  </div>
  <div class="container" style="margin-top:2rem;padding-top:1.25rem;border-top:1px solid rgba(196,154,89,0.18);font-size:0.75rem;color:rgba(247,240,230,0.55);display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
    <span>© <?= date('Y') ?> House of Rashid. All rights reserved.</span>
    <span>Cash on Delivery · Free Shipping Across Pakistan · 7-Day Returns</span>
  </div>
</footer>
<script src="/assets/js/app.js"></script>
</body>
</html>
