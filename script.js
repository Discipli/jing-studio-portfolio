const toggle = document.querySelector('.menu-toggle');
const menu = document.querySelector('.menu-overlay');
const header = document.querySelector('.site-header');
const pageContent = document.querySelectorAll('main, .site-footer, .skip-link');
let closeTimer;

// Header: solid background after the first scroll
if (header) {
  const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
}

if (toggle && menu) {
  const setPageInert = (state) => pageContent.forEach((el) => { el.inert = state; });

  const setOrigin = () => {
    const rect = toggle.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const farthestCorner = Math.max(
      Math.hypot(x, y),
      Math.hypot(window.innerWidth - x, y),
      Math.hypot(x, window.innerHeight - y),
      Math.hypot(window.innerWidth - x, window.innerHeight - y)
    );
    menu.style.setProperty('--menu-x', `${x}px`);
    menu.style.setProperty('--menu-y', `${y}px`);
    menu.style.setProperty('--menu-radius', `${farthestCorner + 32}px`);
  };

  const openMenu = () => {
    window.clearTimeout(closeTimer);
    setOrigin();
    menu.inert = false;
    setPageInert(true); // keyboard focus stays inside the menu
    menu.setAttribute('aria-hidden', 'false');
    menu.classList.remove('is-closing');
    menu.classList.add('is-ready');
    // Two frames so the zero-radius state is painted before the expansion starts.
    requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('is-open')));
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Close navigation');
    document.body.classList.add('menu-active');
    window.setTimeout(() => menu.querySelector('a')?.focus({ preventScroll: true }), 650);
  };

  const closeMenu = () => {
    if (!menu.classList.contains('is-open')) return;
    menu.classList.add('is-closing');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open navigation');
    document.body.classList.remove('menu-active');
    setPageInert(false);
    toggle.focus({ preventScroll: true });
    closeTimer = window.setTimeout(() => {
      menu.classList.remove('is-open', 'is-ready', 'is-closing');
      menu.setAttribute('aria-hidden', 'true');
      menu.inert = true;
    }, 640);
  };

  toggle.addEventListener('click', () => {
    toggle.getAttribute('aria-expanded') === 'true' ? closeMenu() : openMenu();
  });

  // Brief confirmation on the selected link, then close and scroll.
  menu.querySelectorAll('.menu-links a').forEach((link) => {
    link.addEventListener('click', (event) => {
      const destination = link.getAttribute('href');
      if (!destination || !destination.startsWith('#')) { closeMenu(); return; }
      event.preventDefault();
      menu.querySelectorAll('.menu-links a').forEach((item) => item.classList.remove('is-selected'));
      link.classList.add('is-selected');
      window.setTimeout(() => {
        closeMenu();
        document.querySelector(destination)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.setTimeout(() => link.classList.remove('is-selected'), 220);
      }, 160);
    });
  });
  menu.querySelector('.menu-aside a')?.addEventListener('click', closeMenu);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', () => { if (menu.classList.contains('is-open')) setOrigin(); }, { passive: true });
}

// Logo: show the text fallback if the image cannot load (no inline handlers, CSP-safe).
document.querySelectorAll('.brand img').forEach((img) => {
  const fallback = img.nextElementSibling;
  const showFallback = () => { img.style.display = 'none'; if (fallback) fallback.style.display = 'block'; };
  if (img.complete && img.naturalWidth === 0) showFallback();
  else img.addEventListener('error', showFallback, { once: true });
});

const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();

// Vertical project names: shrink the text if it would be longer than its area
// (the area has exactly the image's height), so it never extends past the image.
const fitProjectNames = () => {
  document.querySelectorAll('.project-name').forEach((box) => {
    const text = box.firstElementChild;
    if (!text) return;
    text.style.fontSize = '';
    text.style.letterSpacing = '';
    text.style.marginInlineEnd = '';
    const cs = getComputedStyle(box);
    const room = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const base = parseFloat(getComputedStyle(text).fontSize);
    const length = text.offsetHeight;
    if (room <= 0) return;
    if (box.closest('.project-aurelle, .project-juniper')) {
      // Same relationship as MORROW: the word spans the image height.
      // Grow by size first; if the free side column is too narrow, finish with extra tracking.
      const free = box.closest('section').getBoundingClientRect().right - box.getBoundingClientRect().left - 6;
      let size = base;
      for (let i = 0; i < 3; i += 1) { // a few passes: the font's optical size makes length non-linear
        text.style.fontSize = `${size}px`;
        const rect = text.getBoundingClientRect();
        size = Math.min(size * (room / rect.height), size * (free / rect.width));
      }
      text.style.fontSize = `${size}px`;
      const gap = room - text.getBoundingClientRect().height;
      const letters = text.textContent.length;
      if (gap > 1 && letters > 1) {
        const extra = gap / (letters - 1);
        text.style.letterSpacing = `calc(-.05em + ${extra}px)`;
        text.style.marginInlineEnd = `${-extra}px`;
      }
    } else if (length > room) {
      text.style.fontSize = `${base * (room / length)}px`;
    }
  });
};
fitProjectNames();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitProjectNames);
window.addEventListener('load', fitProjectNames);
let fitFrame;
window.addEventListener('resize', () => { cancelAnimationFrame(fitFrame); fitFrame = requestAnimationFrame(fitProjectNames); }, { passive: true });

// Scroll reveal: plays once per element. The hero is never hidden.
const revealItems = document.querySelectorAll('.section-heading, .intro-grid, .section-intro, .project, .work-note, .service-item, .process-step, .contact-bottom');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const slots = document.querySelectorAll('.slot');
if ('IntersectionObserver' in window && !reduceMotion) {
  const markObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.querySelector('.gutter-mark')?.classList.add('is-visible');
        markObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });
  slots.forEach((slot) => markObserver.observe(slot));
} else {
  slots.forEach((slot) => slot.querySelector('.gutter-mark')?.classList.add('is-visible'));
}
if ('IntersectionObserver' in window && !reduceMotion) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  revealItems.forEach((item) => { item.classList.add('reveal'); observer.observe(item); });
}

// Contact form: sent to Web3Forms (delivers to the studio's email); falls back to a normal form post without JavaScript.
const contactForm = document.querySelector('#contact-form');
if (contactForm) {
  const status = document.querySelector('#form-status');
  const button = contactForm.querySelector('button[type="submit"]');
  const say = (text, error) => { status.textContent = text; status.classList.toggle('is-error', Boolean(error)); };
  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const required = [...contactForm.querySelectorAll('[required]')];
    required.forEach((field) => field.removeAttribute('aria-invalid'));
    const invalid = required.filter((field) => !field.value.trim() || !field.checkValidity());
    const website = contactForm.elements.website;
    if (website.value.trim() && !website.checkValidity()) invalid.push(website);
    if (invalid.length) {
      invalid.forEach((field) => field.setAttribute('aria-invalid', 'true'));
      invalid[0].focus();
      say('Please check the highlighted fields.', true);
      return;
    }
    button.disabled = true;
    say('Sending…', false);
    try {
      const response = await fetch(contactForm.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(contactForm)))
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error('send failed');
      contactForm.reset();
      say('Thank you. Your message was sent and we will reply by email.', false);
    } catch (error) {
      say('Something went wrong. Please try again in a moment.', true);
    } finally {
      button.disabled = false;
    }
  });
}
