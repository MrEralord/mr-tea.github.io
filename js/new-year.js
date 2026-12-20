/*!
 * mr. TEA — New Year decorations
 * Snowfall + twinkling garland + greeting + on/off toggle.
 *
 * Install: put this file into /js and add before </body>:
 *   <script src="js/new-year.js" defer></script>
 *
 * - Active automatically from Dec 1 to Jan 14, then switches itself off.
 * - Test out of season:  index.html?ny=1      Force off:  index.html?ny=0
 * - Skip a page entirely: <html data-no-ny>
 */
(() => {
  'use strict';

  const root = document.documentElement;
  if (root.hasAttribute('data-no-ny')) return;

  /* ---------- Season ---------- */
  const now = new Date();
  const forced = new URLSearchParams(location.search).get('ny');
  const inSeason = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 14);
  if (forced === '0' || (!inSeason && forced !== '1')) return;
  const newYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();

  /* ---------- Preferences ---------- */
  const STORE_KEY = 'mrtea-ny-decor';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const readPref = () => { try { return localStorage.getItem(STORE_KEY) !== 'off'; } catch (e) { return true; } };
  const savePref = on => { try { localStorage.setItem(STORE_KEY, on ? 'on' : 'off'); } catch (e) { /* ignore */ } };
  let enabled = readPref();

  /* ---------- Styles (injected, so no CSS file is needed) ---------- */
  const CSS = `
:root { --ny-wire: rgba(30, 41, 59, .55); --ny-cap: #475569; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { --ny-wire: rgba(226, 232, 240, .5); --ny-cap: #94a3b8; }
}
[data-theme="dark"] { --ny-wire: rgba(226, 232, 240, .5); --ny-cap: #94a3b8; }

.ny-snow {
  position: fixed; top: 0; left: 0; width: 100%; height: 100%;
  pointer-events: none; z-index: 997;
}

.ny-garland {
  position: fixed; left: 0; right: 0; top: 0; height: 0;
  pointer-events: none; z-index: 997;
}
.ny-garland svg { position: absolute; left: 0; top: 0; display: block; }
.ny-wire { fill: none; stroke: var(--ny-wire); stroke-width: 1.6; stroke-linecap: round; }

.ny-bulb {
  position: absolute; width: 10px; height: 15px;
  border-radius: 50% 50% 50% 50% / 38% 38% 62% 62%;
  background: var(--c);
  box-shadow: 0 0 10px 3px rgba(var(--g), .55);
  animation: ny-twinkle 2.2s ease-in-out infinite alternate;
  animation-delay: var(--d);
}
.ny-bulb::before {
  content: ""; position: absolute; left: 50%; top: -4px;
  width: 6px; height: 5px; margin-left: -3px;
  background: var(--ny-cap); border-radius: 1px;
}
@keyframes ny-twinkle { from { opacity: .35; } to { opacity: 1; } }

.ny-greeting {
  display: flex; align-items: center; gap: 8px;
  width: fit-content; max-width: 100%;
  margin: 0 auto 14px; padding: 6px 16px;
  border: 1.5px solid transparent; border-radius: 9999px;
  font-size: var(--fs-sm, .875rem); font-weight: 700;
  color: var(--text-primary, #1a1d23);
  background:
    linear-gradient(var(--bg-secondary, #fff), var(--bg-secondary, #fff)) padding-box,
    linear-gradient(135deg, #ef4444, #f59e0b, #22c55e, #06b6d4) border-box;
}

.ny-toggle {
  flex-shrink: 0; width: 34px; height: 34px;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid var(--border, rgba(0, 0, 0, .1)); border-radius: 9999px;
  background: var(--bg-glass, rgba(0, 0, 0, .03));
  color: var(--text-muted, #9ca3af);
  font-size: 15px; cursor: pointer;
  transition: color .25s ease, border-color .25s ease, background .25s ease;
}
.ny-toggle:hover { border-color: var(--border-hover, rgba(0, 0, 0, .2)); color: var(--text-primary, #1a1d23); }
.ny-toggle[aria-pressed="true"] { color: #06b6d4; border-color: #06b6d4; background: rgba(6, 182, 212, .1); }
.ny-toggle:focus-visible { outline: 2px solid #06b6d4; outline-offset: 2px; }
.ny-toggle--float {
  position: fixed; left: 14px; bottom: 14px; z-index: 996;
  background: var(--bg-secondary, #fff); box-shadow: 0 2px 10px rgba(0, 0, 0, .12);
}

@media (prefers-reduced-motion: reduce) { .ny-bulb { animation: none; opacity: .9; } }
@media print { .ny-snow, .ny-garland, .ny-greeting, .ny-toggle { display: none !important; } }
`;
  const styleEl = document.createElement('style');
  styleEl.id = 'ny-style';
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  /* ---------- Theme detection (light snow needs an outline on light pages) ---------- */
  const mqDark = window.matchMedia('(prefers-color-scheme: dark)');
  let dark = false;
  const detectTheme = () => {
    const t = root.getAttribute('data-theme');
    dark = t ? t === 'dark' : mqDark.matches;
  };
  detectTheme();
  new MutationObserver(detectTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  mqDark.addEventListener('change', detectTheme);

  /* ============================================================
     SNOW
     ============================================================ */
  const TAU = Math.PI * 2;
  let canvas = null, ctx = null, flakes = [], raf = 0, last = 0, W = 0, H = 0;

  const makeFlake = randomY => {
    const crystal = Math.random() < 0.2;
    const s = crystal ? 5 + Math.random() * 5 : 1 + Math.random() * 2.6;
    return {
      x: Math.random() * W,
      y: randomY ? Math.random() * H : -s * 2,
      s, c: crystal,
      vy: crystal ? 0.3 + s * 0.05 + Math.random() * 0.2 : 0.45 + s * 0.15 + Math.random() * 0.3,
      sway: 0.25 + Math.random() * 0.6,
      freq: 0.0006 + Math.random() * 0.001,
      ph: Math.random() * TAU,
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 0.02,
      a: 0.55 + Math.random() * 0.4
    };
  };

  const resizeCanvas = () => {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = root.clientWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.max(30, Math.min(100, Math.round((W * H) / 24000)));
    while (flakes.length < target) flakes.push(makeFlake(true));
    flakes.length = Math.min(flakes.length, target);
  };

  const drawCrystal = f => {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      ctx.rotate(Math.PI / 3);
      ctx.moveTo(0, 0); ctx.lineTo(0, f.s);
      ctx.moveTo(0, f.s * 0.55); ctx.lineTo(f.s * 0.28, f.s * 0.82);
      ctx.moveTo(0, f.s * 0.55); ctx.lineTo(-f.s * 0.28, f.s * 0.82);
    }
    ctx.stroke();
    ctx.restore();
  };

  const frame = t => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(t - last || 16.7, 50) / 16.67;
    last = t;
    const wind = Math.sin(t * 0.0003) * 0.35;

    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.strokeStyle = dark ? '#ffffff' : '#2e86be';

    for (let i = 0; i < flakes.length; i++) {
      let f = flakes[i];
      f.y += f.vy * dt;
      f.x += (Math.sin(t * f.freq + f.ph) * f.sway + wind * (0.4 + f.s * 0.08)) * dt;
      f.rot += f.vr * dt;

      if (f.y > H + f.s * 2) { f = flakes[i] = makeFlake(false); }
      if (f.x < -20) f.x = W + 20;
      else if (f.x > W + 20) f.x = -20;

      if (f.c) {
        ctx.globalAlpha = f.a;
        drawCrystal(f);
      } else {
        if (!dark) {
          ctx.globalAlpha = f.a * 0.4;
          ctx.fillStyle = '#3894c8';
          ctx.beginPath(); ctx.arc(f.x, f.y, f.s + 0.9, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = f.a;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.s, 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  };

  const startSnow = () => {
    if (canvas || reduceMotion) return;
    canvas = document.createElement('canvas');
    canvas.className = 'ny-snow';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    flakes = [];
    resizeCanvas();
    last = 0;
    raf = requestAnimationFrame(frame);
  };

  const stopSnow = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (canvas) canvas.remove();
    canvas = ctx = null;
    flakes = [];
  };

  document.addEventListener('visibilitychange', () => {
    if (!canvas) return;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  });

  /* ============================================================
     GARLAND (hangs right under the sticky header)
     ============================================================ */
  const COLORS = [
    ['#ef4444', '239,68,68'],
    ['#f59e0b', '245,158,11'],
    ['#22c55e', '34,197,94'],
    ['#06b6d4', '6,182,212'],
    ['#a855f7', '168,85,247']
  ];
  const SAG = 11;
  let garland = null, garlandW = 0;

  const headerBottom = () => {
    const h = document.querySelector('.mobile-header');
    return h ? Math.max(0, Math.round(h.getBoundingClientRect().bottom)) : 0;
  };

  const buildGarland = () => {
    if (!garland) {
      garland = document.createElement('div');
      garland.className = 'ny-garland';
      garland.setAttribute('aria-hidden', 'true');
      document.body.appendChild(garland);
      garlandW = 0;
    }
    garland.style.top = headerBottom() + 'px';

    const w = root.clientWidth;
    if (w === garlandW) return;
    garlandW = w;

    const n = Math.max(4, Math.round(w / (w < 600 ? 42 : 58)));
    const step = w / n;
    let d = 'M0 0';
    for (let i = 0; i < n; i++) {
      d += ` Q${(i * step + step / 2).toFixed(1)} ${SAG * 2} ${((i + 1) * step).toFixed(1)} 0`;
    }
    let html = `<svg width="${w}" height="${SAG + 2}" viewBox="0 0 ${w} ${SAG + 2}"><path class="ny-wire" d="${d}"/></svg>`;
    for (let i = 0; i < n; i++) {
      const c = COLORS[i % COLORS.length];
      const delay = -(((i * 7) % 5) * 0.45);
      html += `<span class="ny-bulb" style="left:${(i * step + step / 2 - 5).toFixed(1)}px;top:${SAG + 3}px;--c:${c[0]};--g:${c[1]};--d:${delay}s"></span>`;
    }
    garland.innerHTML = html;
  };

  const removeGarland = () => {
    if (garland) garland.remove();
    garland = null;
  };

  /* ============================================================
     GREETING (hero pill, follows the EN / RU / KZ switcher)
     ============================================================ */
  const GREETINGS = {
    en: `Happy New Year ${newYear}!`,
    ru: `С Новым ${newYear} годом!`,
    kz: `Жаңа ${newYear} жылыңызбен!`
  };
  let greeting = null;

  const currentLang = () => {
    const btn = document.querySelector('.lang-btn.active');
    let l = (btn && btn.getAttribute('data-lang')) || root.lang || 'en';
    l = String(l).slice(0, 2).toLowerCase();
    return l === 'kk' ? 'kz' : l;
  };

  const setGreetingText = () => {
    if (!greeting) return;
    greeting.innerHTML = `<span aria-hidden="true">🎄</span><span>${GREETINGS[currentLang()] || GREETINGS.en}</span><span aria-hidden="true">✨</span>`;
  };

  const addGreeting = () => {
    const hero = document.querySelector('.hero');
    if (!hero || greeting) return;
    greeting = document.createElement('div');
    greeting.className = 'ny-greeting';
    hero.insertBefore(greeting, hero.querySelector('.hero-badge'));
    setGreetingText();
  };

  const removeGreeting = () => {
    if (greeting) greeting.remove();
    greeting = null;
  };

  const langBox = document.querySelector('.lang-switcher');
  if (langBox) {
    new MutationObserver(setGreetingText).observe(langBox, {
      attributes: true, subtree: true, attributeFilter: ['class']
    });
  }

  /* ============================================================
     TOGGLE (sidebar footer, next to the theme switch)
     ============================================================ */
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'ny-toggle';
  toggle.setAttribute('aria-label', 'New Year decorations');
  toggle.title = 'New Year decorations';
  toggle.innerHTML = '<i class="fas fa-snowflake" aria-hidden="true"></i>';

  const footer = document.querySelector('.sidebar-footer');
  const themeBtn = document.getElementById('theme-toggle');
  if (footer) {
    footer.insertBefore(toggle, themeBtn && themeBtn.parentNode === footer ? themeBtn : null);
  } else {
    toggle.classList.add('ny-toggle--float');
    document.body.appendChild(toggle);
  }

  const apply = () => {
    toggle.setAttribute('aria-pressed', String(enabled));
    if (enabled) {
      buildGarland();
      addGreeting();
      startSnow();
    } else {
      removeGarland();
      removeGreeting();
      stopSnow();
    }
  };

  toggle.addEventListener('click', () => {
    enabled = !enabled;
    savePref(enabled);
    apply();
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!enabled) return;
      buildGarland();
      resizeCanvas();
    }, 150);
  });

  apply();
})();
