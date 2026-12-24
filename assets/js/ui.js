// Full-screen mobile menu: toggle button, Escape to close, closes when a link is chosen.
export function initMenu(doc) {
  const button = doc.getElementById('menu-toggle');
  const menu = doc.getElementById('site-menu');
  if (!button || !menu) return;
  const root = doc.documentElement;
  // While the overlay is open, the page behind it must not take focus or clicks.
  const behind = [doc.getElementById('main'), doc.querySelector('.site-footer')].filter(Boolean);

  const setOpen = open => {
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? button.dataset.labelClose : button.dataset.labelOpen);
    root.classList.toggle('menu-open', open);
    behind.forEach(el => { el.inert = open; });
  };

  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    setOpen(open);
    if (open) menu.querySelector('a')?.focus();
  });
  doc.addEventListener('keydown', event => {
    if (event.key === 'Escape' && root.classList.contains('menu-open')) {
      setOpen(false);
      button.focus();
    }
  });
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) setOpen(false);
  });
  // Widening past the mobile breakpoint hides the overlay, so close it too.
  doc.defaultView?.matchMedia?.('(min-width: 860px)').addEventListener?.('change', e => { if (e.matches) setOpen(false); });
}

// Sections fade up with a light sweep the first time they enter the viewport.
export function initReveal(doc) {
  doc.documentElement.classList.add('reveal-ready');
  const items = [...doc.querySelectorAll('.reveal')];
  const win = doc.defaultView;
  if (!('IntersectionObserver' in win)) {
    items.forEach(el => el.classList.add('is-in'));
    return;
  }
  const observer = new win.IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
  items.forEach(el => observer.observe(el));
}

const MAX_TILT = 8; // degrees

// Cards lean toward the pointer or finger.
export function initTilt(doc) {
  for (const card of doc.querySelectorAll('[data-tilt]')) {
    const lean = e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--tilt-x', `${(-y * MAX_TILT * 2).toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${(x * MAX_TILT * 2).toFixed(2)}deg`);
      card.style.setProperty('--glare-x', `${((x + 0.5) * 100).toFixed(1)}%`);
      card.style.setProperty('--glare-y', `${((y + 0.5) * 100).toFixed(1)}%`);
      card.classList.add('is-tilting');
    };
    const reset = () => {
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
      card.classList.remove('is-tilting');
    };
    card.addEventListener('pointermove', lean);
    card.addEventListener('pointerdown', lean);
    card.addEventListener('pointerleave', reset);
    card.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') reset(); });
    card.addEventListener('pointercancel', reset);
  }
}

// Screenshot gallery: native swipe + scroll-snap on touch; arrow buttons for mouse users.
export function initGallery(doc) {
  const win = doc.defaultView;
  const finePointer = win.matchMedia?.('(pointer: fine)').matches;
  for (const gallery of doc.querySelectorAll('[data-gallery]')) {
    const track = gallery.querySelector('.gallery-track');
    const prev = gallery.querySelector('.gallery-btn.prev');
    const next = gallery.querySelector('.gallery-btn.next');
    if (!track || !prev || !next) continue;
    const step = () => (track.querySelector('.shot')?.getBoundingClientRect().width ?? track.clientWidth) + 16;
    const update = () => {
      const overflows = track.scrollWidth > track.clientWidth + 2;
      prev.hidden = next.hidden = !finePointer || !overflows;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    };
    prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
    next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
    track.addEventListener('scroll', update, { passive: true });
    win.addEventListener('resize', update);
    // Lazy screenshots change the track width once they load.
    track.querySelectorAll('img').forEach(img => img.addEventListener('load', update));
    update();
  }
}

// The browser mini game: its page (and sound) is only loaded once the visitor presses Play.
export function initPlayFrame(doc) {
  for (const box of doc.querySelectorAll('[data-play-frame]')) {
    const start = box.querySelector('[data-play-start]');
    start?.addEventListener('click', () => {
      const frame = doc.createElement('iframe');
      frame.title = box.dataset.playTitle;
      frame.allow = 'autoplay';
      // Hand the keyboard to the game, so arrows and space work straight away.
      frame.addEventListener('load', () => {
        frame.focus();
        pauseOffScreen(doc.defaultView, frame);
      }, { once: true });
      frame.src = box.dataset.playSrc;
      start.replaceWith(frame);
      frame.focus();
    });
  }
}

// Scrolled out of view, the game is told its page is hidden: it already pauses and goes quiet then.
function pauseOffScreen(win, frame) {
  if (!win.IntersectionObserver) return;
  new win.IntersectionObserver(entries => {
    const page = frame.contentDocument;
    if (!page) return;
    if (entries.at(-1).isIntersecting) delete page.hidden;
    else Object.defineProperty(page, 'hidden', { configurable: true, get: () => true });
    page.dispatchEvent(new frame.contentWindow.Event('visibilitychange'));
  }).observe(frame);
}

// Touch has no hover, so a tap triggers the glitch for a moment.
export function initGlitchTap(doc) {
  for (const el of doc.querySelectorAll('.glitch-on-hover')) {
    el.addEventListener('pointerdown', () => {
      el.classList.add('is-glitching');
      setTimeout(() => el.classList.remove('is-glitching'), 700);
    });
  }
}
