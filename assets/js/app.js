document.addEventListener('DOMContentLoaded', () => {
  const csrfMeta = document.querySelector('meta[name="csrf-token"]');
  const csrfToken = csrfMeta ? csrfMeta.getAttribute('content') || '' : '';

  // Add to cart AJAX handler
  document.querySelectorAll('[data-add-cart]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const productId = btn.getAttribute('data-add-cart');
      const qtyInput = document.getElementById('detail-qty');
      const quantity = qtyInput ? Number(qtyInput.value || 1) : 1;

      const res = await fetch('/cart/add.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({ product_id: Number(productId), quantity }),
      });
      const data = await res.json();
      const countEl = document.getElementById('header-cart-count');
      if (countEl && typeof data.count === 'number') {
        countEl.textContent = String(data.count);
      }
      const original = btn.textContent;
      btn.textContent = 'Added to Bag';
      setTimeout(() => {
        btn.textContent = original;
      }, 1400);
    });
  });

  // Wishlist AJAX toggle
  document.querySelectorAll('[data-wishlist-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const productId = btn.getAttribute('data-wishlist-toggle');
      const res = await fetch('/account/wishlist-toggle.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({ product_id: Number(productId) }),
      });
      const data = await res.json();
      btn.classList.toggle('is-active', Boolean(data.saved));
      btn.textContent = data.saved ? '♥' : '♡';
    });
  });

  // Cinematic 5-scene campaign filmstrip player
  const scenes = [
    {
      chapter: '01. The Arrival',
      caption: 'A stylish gentleman and lady step into the marble-arched House of Rashid salon.',
      image: '/assets/images/cinema-scene-1.svg',
    },
    {
      chapter: '02. The Ritual',
      caption: 'Warm amber light catches the first mist of Rashid Noir applied before evening.',
      image: '/assets/images/cinema-scene-2.svg',
    },
    {
      chapter: '03. The Flacon',
      caption: 'Hand-finished crimson glass, engraved gold HR crest, and smoked ambergris extrait.',
      image: '/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.15_PM__1__cff3bc6e.jpeg',
    },
    {
      chapter: '04. The Presence',
      caption: 'Draped in crimson silk, an enduring signature lingers long after dusk.',
      image: '/assets/images/cinema-scene-4.svg',
    },
    {
      chapter: '05. House of Rashid',
      caption: 'Signature fragrances crafted for distinction across Pakistan.',
      image: '/assets/aistudio/WhatsApp_Image_2026-12-07_at_6.39.15_PM_0f10c382.jpeg',
    },
  ];

  const cinemaImg = document.getElementById('cinema-active-image');
  const cinemaChapter = document.getElementById('cinema-chapter');
  const cinemaCaption = document.getElementById('cinema-caption');
  const cinemaToggle = document.getElementById('cinema-toggle');

  if (cinemaImg && cinemaChapter && cinemaCaption) {
    let idx = 0;
    let playing = true;

    const renderScene = (nextIdx) => {
      idx = nextIdx;
      const s = scenes[idx];
      cinemaImg.setAttribute('src', s.image);
      cinemaChapter.textContent = s.chapter;
      cinemaCaption.textContent = s.caption;
      document.querySelectorAll('[data-scene-btn]').forEach((b, i) => {
        b.classList.toggle('active', i === idx);
      });
    };

    const interval = setInterval(() => {
      if (playing) {
        renderScene((idx + 1) % scenes.length);
      }
    }, 4500);

    if (cinemaToggle) {
      cinemaToggle.addEventListener('click', () => {
        playing = !playing;
        cinemaToggle.textContent = playing ? 'Pause Reel' : 'Play Reel';
      });
    }

    document.querySelectorAll('[data-scene-btn]').forEach((btn, i) => {
      btn.addEventListener('click', () => {
        playing = false;
        if (cinemaToggle) cinemaToggle.textContent = 'Play Reel';
        renderScene(i);
      });
    });

    window.addEventListener('beforeunload', () => clearInterval(interval));
  }
});
