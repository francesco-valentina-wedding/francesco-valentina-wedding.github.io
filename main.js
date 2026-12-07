// The shared link always opens on the first page: drop any #section left in
// the address (e.g. copied after using the menu) and don't restore old scroll.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (location.hash) {
  history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo(0, 0);
  window.addEventListener('load', () => window.scrollTo(0, 0));
}

// Top bar, full-screen menu, guest poll, honeymoon road map animation.
// Countdown, weather, RSVP and copy buttons live in script.js.

(function () {
  const bar = document.getElementById('topbar');
  if (!bar) return;
  const onScroll = () => bar.classList.toggle('scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
})();

(function () {
  const toggle = document.getElementById('menu-toggle');
  const menu = document.getElementById('menu');
  const closeBtn = document.getElementById('menu-close');
  if (!toggle || !menu) return;

  menu.querySelectorAll('li').forEach((li, i) => { li.style.transitionDelay = `${0.04 + i * 0.03}s`; });

  const isOpen = () => document.body.classList.contains('menu-open');

  function open() {
    document.body.classList.add('menu-open');
    toggle.setAttribute('aria-expanded', 'true');
    closeBtn.focus();
  }

  function close(returnFocus) {
    document.body.classList.remove('menu-open');
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) toggle.focus();
  }

  toggle.addEventListener('click', open);
  closeBtn.addEventListener('click', () => close(true));
  // Close before the browser follows the anchor: with body overflow hidden the
  // scroll to the section would not happen.
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => close(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) close(true); });
})();

// "Pezzi di noi" stories. Each progress bar's CSS animation is the timer: when
// it ends the next chapter starts. Paused while off screen, while the tab is
// hidden or while held down; with reduced motion there is no animation, so the
// guest moves on by tapping.
(function () {
  const root = document.querySelector('[data-stories]');
  if (!root) return;
  const slides = Array.from(root.querySelectorAll('.story'));
  const bars = Array.from(root.querySelectorAll('.stories-bars span'));
  const count = root.querySelector('.stories-count');
  let current = 0;
  let visible = false;
  let held = false;
  let pressedAt = 0;
  let longPress = false;

  const sync = () => root.classList.toggle('paused', !visible || held || document.hidden);

  function show(n) {
    current = (n + slides.length) % slides.length;
    slides.forEach((s, k) => {
      s.classList.toggle('on', k === current);
      s.inert = k !== current;
    });
    bars.forEach((b, k) => {
      b.classList.toggle('done', k < current);
      b.classList.remove('on');
    });
    void bars[current].offsetWidth; // restart the bar animation
    bars[current].classList.add('on');
    root.classList.toggle('at-end', current === slides.length - 1);
    count.textContent = `${current + 1}/${slides.length}`;
  }

  // The last chapter stays on screen: no loop back to the start by itself.
  root.addEventListener('animationend', (e) => {
    if (e.animationName === 'fill' && current < slides.length - 1) show(current + 1);
  });

  // A long press pauses; releasing it must not also count as a tap.
  root.addEventListener('pointerdown', () => { pressedAt = Date.now(); held = true; sync(); });
  root.addEventListener('pointerup', () => { longPress = Date.now() - pressedAt > 400; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
    root.addEventListener(ev, () => { held = false; sync(); }));

  function hearts(x, y) {
    for (let k = 0; k < 6; k++) {
      const h = document.createElement('span');
      h.className = 'story-heart';
      h.style.left = `${x + (Math.random() - 0.5) * 40}px`;
      h.style.top = `${y + (Math.random() - 0.5) * 30}px`;
      h.style.setProperty('--hx', `${(Math.random() - 0.5) * 90}px`);
      h.style.setProperty('--hr', `${(Math.random() - 0.5) * 40}deg`);
      h.style.animationDelay = `${k * 0.07}s`;
      h.addEventListener('animationend', () => h.remove());
      root.appendChild(h);
    }
  }

  // Pointer taps: left third goes back, the rest goes forward. A second tap
  // within 280 ms turns the pair into a double tap (hearts, no page turn).
  let pendingTap = 0;
  root.addEventListener('click', (e) => {
    if (e.detail === 0 || e.target.closest('a, button:not(.stories-prev):not(.stories-next)')) return;
    if (longPress) { longPress = false; return; }
    const box = root.getBoundingClientRect();
    if (pendingTap) {
      clearTimeout(pendingTap);
      pendingTap = 0;
      hearts(e.clientX - box.left, e.clientY - box.top);
      return;
    }
    const step = e.clientX - box.left < box.width * 0.35 ? -1 : 1;
    pendingTap = setTimeout(() => { pendingTap = 0; show(current + step); }, 280);
  });
  // Keyboard (Enter/Space on the hidden buttons): no double-tap wait.
  root.querySelector('.stories-prev').addEventListener('click', (e) => { if (e.detail === 0) show(current - 1); });
  root.querySelector('.stories-next').addEventListener('click', (e) => { if (e.detail === 0) show(current + 1); });

  // Poll sticker: votes through the matching Scommesse button, so the vote is
  // stored and sent exactly like the ones cast down there.
  root.querySelectorAll('[data-poll-sticker]').forEach((box) => {
    const q = box.dataset.pollSticker;
    const mirror = () => {
      let voted = false;
      box.querySelectorAll('[data-vote]').forEach((b) => {
        const twin = document.querySelector(`.poll [data-poll="${q}"] [data-vote="${b.dataset.vote}"]`);
        const on = twin?.getAttribute('aria-pressed') === 'true';
        b.setAttribute('aria-pressed', String(on));
        voted = voted || on;
      });
      box.querySelector('.sticker-poll-more').hidden = !voted;
    };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-vote]');
      if (!b) return;
      document.querySelector(`.poll [data-poll="${q}"] [data-vote="${b.dataset.vote}"]`)?.click();
      mirror();
    });
    mirror();
  });

  // Countdown sticker on the last chapter (WEDDING_DATE comes from script.js).
  const days = root.querySelector('[data-days]');
  if (days && typeof WEDDING_DATE !== 'undefined') {
    const d = Math.ceil((WEDDING_DATE - new Date()) / 86400000);
    days.textContent = d > 0 ? d : 'oggi!';
    if (d <= 0) days.nextElementSibling.textContent = 'ci siamo';
  }
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') show(current + 1);
    if (e.key === 'ArrowLeft') show(current - 1);
  });

  document.addEventListener('visibilitychange', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      sync();
    }, { threshold: 0.5 }).observe(root);
  } else {
    visible = true;
  }
  show(0);
  sync();
})();

// The RSVP Apps Script also stores poll votes (see google-apps-script.gs), so
// every form on the page talks to the same endpoint.
const SHEET_URL = document.getElementById('rsvp-form')?.action;

function storageGet(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

// Guest poll. Guests only see their own choice; the running results are for the
// couple and live in the "Risultati" sheet. An anonymous per-device id lets a
// guest change their mind: the sheet counts only the latest vote per id.
(function () {
  const poll = document.querySelector('.poll');
  if (!poll) return;
  const result = poll.querySelector('.poll-result');
  const questions = Array.from(poll.querySelectorAll('[data-poll]'));

  let voter = storageGet('fv-voter', null);
  if (!voter) {
    voter = (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    storageSet('fv-voter', voter);
  }
  const votes = storageGet('fv-poll', {});

  function paint() {
    questions.forEach((q) => {
      q.querySelectorAll('[data-vote]').forEach((b) => {
        b.setAttribute('aria-pressed', String(votes[q.dataset.poll] === b.dataset.vote));
      });
    });
  }

  function send(question, answer) {
    if (!SHEET_URL) return;
    const body = new FormData();
    body.append('type', 'vote');
    body.append('voter', voter);
    body.append('question', question);
    body.append('answer', answer);
    fetch(SHEET_URL, { method: 'POST', body }).catch(() => { /* keep the local vote */ });
  }

  questions.forEach((q) => {
    q.querySelectorAll('[data-vote]').forEach((b) => {
      b.addEventListener('click', () => {
        if (votes[q.dataset.poll] === b.dataset.vote) return;
        votes[q.dataset.poll] = b.dataset.vote;
        storageSet('fv-poll', votes);
        paint();
        const done = questions.every((x) => votes[x.dataset.poll]);
        result.textContent = done
          ? 'Scommesse chiuse! I verdetti il 22 maggio 😉'
          : `Segnato: ${b.dataset.vote}! Lo scopriremo il 22 maggio…`;
        send(q.dataset.poll, b.dataset.vote);
      });
    });
  });

  paint();
})();

// Honeymoon map: the SVG timelines (car, then plane) are held at the start and
// played once when the map comes into view. Without JS they simply run on load.
// On phones the map is wider than the screen: the strip scrolls to keep the car
// (then the plane) in view, until the guest scrolls it by hand.
(function () {
  const strip = document.querySelector('.trip-strip');
  const trip = strip?.querySelector('.trip');
  const map = trip?.querySelector('svg.trip-map');
  if (!map) return;
  const DRIVE = 6.5, END = 9.7; // seconds, as in the SVG animations

  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    map.pauseAnimations();
    map.setCurrentTime(END);
    return;
  }
  map.pauseAnimations();
  map.setCurrentTime(0);

  const car = map.querySelector('.car');
  const plane = map.querySelector('.plane');
  let follow = true;
  ['pointerdown', 'touchstart', 'wheel'].forEach((ev) =>
    strip.addEventListener(ev, () => { follow = false; }, { passive: true }));

  function track() {
    const t = map.getCurrentTime();
    if (follow && strip.scrollWidth > strip.clientWidth) {
      const r = (t < DRIVE ? car : plane).getBoundingClientRect();
      const s = strip.getBoundingClientRect();
      strip.scrollLeft += (r.left + r.width / 2) - (s.left + s.width / 2);
    }
    if (t < END) requestAnimationFrame(track);
  }

  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    map.setCurrentTime(0);
    map.unpauseAnimations();
    trip.classList.add('driving');
    setTimeout(() => trip.classList.remove('driving'), DRIVE * 1000);
    requestAnimationFrame(track);
  }, { threshold: 0.5 });
  io.observe(strip);
})();
