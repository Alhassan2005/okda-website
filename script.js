// OKDA — responsive interactions and subtle motion
const menuBtn = document.getElementById('menuBtn');
const navLinks = document.getElementById('navLinks');
const navbar = document.getElementById('navbar');
const scrollProgress = document.getElementById('scrollProgress');

// Mobile navigation
if (menuBtn && navLinks) {
  menuBtn.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('is-open');
    menuBtn.classList.toggle('is-open', isOpen);
    menuBtn.setAttribute('aria-expanded', String(isOpen));
    document.body.classList.toggle('nav-open', isOpen);
  });

  navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('is-open');
      menuBtn.classList.remove('is-open');
      menuBtn.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('nav-open');
    });
  });
}

// Header state and reading progress
function updateScrollUI() {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
  if (scrollProgress) scrollProgress.style.width = `${progress}%`;
  if (navbar) navbar.classList.toggle('is-scrolled', window.scrollY > 35);
}
window.addEventListener('scroll', updateScrollUI, { passive: true });
updateScrollUI();

// Fade-in sections when they enter the viewport
const revealItems = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add('is-visible'));
}

// About image slider: random order, supports any number of images
const aboutSlider = document.getElementById('aboutSlider');
if (aboutSlider) {
  const slides = Array.from(aboutSlider.querySelectorAll('img'));
  if (slides.length > 0) {
    // Fisher-Yates shuffle avoids biased random ordering
    for (let i = slides.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [slides[i], slides[j]] = [slides[j], slides[i]];
    }
    slides.forEach((slide) => aboutSlider.appendChild(slide));

    let activeIndex = 0;
    const counter = document.querySelector('.story-media__caption span');
    const showSlide = (index) => {
      slides.forEach((slide, slideIndex) => {
        slide.classList.toggle('active', slideIndex === index);
      });
      if (counter) counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    };
    showSlide(activeIndex);
    if (slides.length > 1) {
      window.setInterval(() => {
        activeIndex = (activeIndex + 1) % slides.length;
        showSlide(activeIndex);
      }, 4200);
    }
  }
}

// Dynamic copyright year
document.getElementById('year')?.replaceChildren(String(new Date().getFullYear()));


// Image lightbox: opens any collection piece photo (or the product hero) full size,
// with close, previous/next, keyboard and swipe support.
(function () {
  const heroTrigger = document.querySelector('.product-image-trigger');
  const pieceImages = Array.prototype.slice.call(document.querySelectorAll('.piece-card__media img'));
  if (!heroTrigger && !pieceImages.length) return;

  const viewer = document.createElement('div');
  viewer.className = 'product-image-viewer';
  viewer.hidden = true;
  viewer.setAttribute('role', 'dialog');
  viewer.setAttribute('aria-modal', 'true');
  viewer.setAttribute('aria-label', 'عرض صورة السجادة بالحجم الكامل');
  viewer.innerHTML = [
    '<button type="button" class="product-image-viewer__close" aria-label="إغلاق الصورة">&times;</button>',
    '<button type="button" class="product-image-viewer__nav product-image-viewer__nav--prev" aria-label="الصورة السابقة" hidden>&#8249;</button>',
    '<figure class="product-image-viewer__stage"><img class="product-image-viewer__image" alt=""><figcaption class="product-image-viewer__caption"></figcaption></figure>',
    '<button type="button" class="product-image-viewer__nav product-image-viewer__nav--next" aria-label="الصورة التالية" hidden>&#8250;</button>'
  ].join('');
  document.body.appendChild(viewer);

  const fullImage = viewer.querySelector('.product-image-viewer__image');
  const caption = viewer.querySelector('.product-image-viewer__caption');
  const closeButton = viewer.querySelector('.product-image-viewer__close');
  const prevButton = viewer.querySelector('.product-image-viewer__nav--prev');
  const nextButton = viewer.querySelector('.product-image-viewer__nav--next');
  let gallery = [];
  let index = 0;
  let previousFocus = null;

  const render = () => {
    const item = gallery[index];
    if (!item) return;
    fullImage.src = item.src;
    fullImage.alt = item.alt || 'صورة سجادة من عُقدة';
    const many = gallery.length > 1;
    caption.textContent = many ? (index + 1) + ' / ' + gallery.length : '';
    prevButton.hidden = !many;
    nextButton.hidden = !many;
  };

  const step = (delta) => {
    if (gallery.length < 2) return;
    index = (index + delta + gallery.length) % gallery.length;
    render();
  };

  const openViewer = (items, startIndex) => {
    gallery = items;
    index = startIndex || 0;
    previousFocus = document.activeElement;
    render();
    viewer.hidden = false;
    document.body.style.overflow = 'hidden';
    closeButton.focus();
  };

  const closeViewer = () => {
    viewer.hidden = true;
    document.body.style.overflow = '';
    fullImage.removeAttribute('src');
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  };

  const pieceItems = () => pieceImages.map((img) => ({ src: img.currentSrc || img.src, alt: img.alt }));

  if (heroTrigger) {
    const heroImage = heroTrigger.querySelector('img');
    heroTrigger.addEventListener('click', () => {
      if (heroImage) openViewer([{ src: heroImage.currentSrc || heroImage.src, alt: heroImage.alt }], 0);
    });
  }

  pieceImages.forEach((img, i) => {
    img.addEventListener('click', (event) => {
      event.preventDefault();
      openViewer(pieceItems(), i);
    });
  });

  closeButton.addEventListener('click', closeViewer);
  prevButton.addEventListener('click', (event) => { event.stopPropagation(); step(-1); });
  nextButton.addEventListener('click', (event) => { event.stopPropagation(); step(1); });
  viewer.addEventListener('click', (event) => {
    if (event.target === viewer || (event.target.classList && event.target.classList.contains('product-image-viewer__stage'))) closeViewer();
  });
  document.addEventListener('keydown', (event) => {
    if (viewer.hidden) return;
    if (event.key === 'Escape') closeViewer();
    else if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === 'ArrowRight') step(1);
  });

  let touchX = null;
  let touchY = null;
  viewer.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) return;
    touchX = event.touches[0].clientX;
    touchY = event.touches[0].clientY;
  }, { passive: true });
  viewer.addEventListener('touchend', (event) => {
    if (touchX === null) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchX;
    const dy = touch.clientY - touchY;
    touchX = null;
    touchY = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  });
})();

// Language memory: keep the visitor's language choice across pages and on return visits.
(function () {
  var path = location.pathname.replace(/\.html$/, '').replace(/\/+$/, '');
  if (path === '/index') path = '';
  var GUIDES = ['handmade-vs-machine', 'motifs', 'size-guide', 'care'];

  function counterpart(p) {
    if (p === '' || p === '/') return '/en';
    if (p === '/en') return '/';
    if (p === '/about') return '/en-about';
    if (p === '/en-about') return '/about';
    if (p === '/guides') return '/en-guides';
    if (p === '/en-guides') return '/guides/';
    var g = p.match(/^\/guides\/([a-z0-9-]+)$/);
    if (g && GUIDES.indexOf(g[1]) >= 0) return '/en-guides-' + g[1];
    var ge = p.match(/^\/en-guides-([a-z0-9-]+)$/);
    if (ge && GUIDES.indexOf(ge[1]) >= 0) return '/guides/' + ge[1];
    var pr = p.match(/^\/products\/([a-z0-9-]+)$/);
    if (pr) return '/en-' + pr[1];
    var en = p.match(/^\/en-([a-z0-9-]+)$/);
    if (en) return '/products/' + en[1];
    return null;
  }

  var other = counterpart(path);
  var isEn = path === '/en' || path.indexOf('/en-') === 0;

  // Point every switch link at the real counterpart of this page.
  document.querySelectorAll('[data-lang-link]').forEach(function (a) {
    if (other) a.setAttribute('href', other);
  });

  var want = null;
  try { want = localStorage.getItem('okda-lang'); } catch (e) {}
  if (!other || !want) return;
  if (want === 'en' && !isEn) location.replace(other);
  if (want === 'ar' && isEn) location.replace(other);
})();
