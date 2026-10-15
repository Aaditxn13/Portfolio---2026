// Home intro: doubles as the page loader and morphs into the real hero.
//
// Loading:  all eight rulers sit packed around a single pixel — a miniature of
//           the hero grid (3×3 cells of one grid unit: the pixel in the middle,
//           the four corner squares in the corner cells). Only the ruler
//           dashes march while the page loads. The rulers are short here and
//           grow to full length as they spread.
// Morph:    the rulers spread out to their final positions and the pixel grows
//           with them into the headline panel (the rulers set the container's
//           size the whole way). It stays empty and in the panel tone until it
//           has settled. Then the copy,
//           stickers, stamp and nav settle in, and the colour pixels flicker on
//           once, in place.
//
// Sound (asset/scroll-sound.js): ticks as the rulers draw in, a quiet clock
// tick while loading, a soft whoosh as the grid spreads, a thud as it settles
// and a bell-like jingle as the pixels flicker. Browsers mute pages until the visitor
// interacts, so on a first visit the loader is often silent; nothing queues.
//
// Every animation runs on the actual hero elements, using the individual
// `translate` / `scale` properties so it composes with each element's own CSS
// transform and finishes exactly on the designed layout.
// Runs once per session; add ?intro to the URL to replay it.
(function () {
    const root = document.documentElement;
    if (!root.classList.contains('hero-intro')) return;

    const $ = (sel) => Array.from(document.querySelectorAll(sel));
    const visible = (el) => el.offsetParent !== null && getComputedStyle(el).display !== 'none';
    const centre = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };

    const panel = document.querySelector('.hero-v2__headline');
    const byY = (a, b) => centre(a).y - centre(b).y;
    const byX = (a, b) => centre(a).x - centre(b).x;
    const hLines = $('.hero-v2__line--h1, .hero-v2__line--h2, .hero-v2__line--h3, .hero-v2__line--h4').sort(byY);
    const vLines = $('.hero-v2__line--v1, .hero-v2__line--v2, .hero-v2__line--v3, .hero-v2__line--v4').sort(byX);
    const corners = $('.hero-v2__corner');
    const pixels = $('.hero-v2__pixel').filter(visible);
    const headlineLines = $('.hero-v2__headline-line');
    const tag = document.querySelector('.hero-v2__tag');
    const stickers = $('.hero-v2__sticker');
    const credit = document.querySelector('.hero-v2__credit');
    const stamp = document.querySelector('.hero-v2__stamp');
    if (!panel || hLines.length !== 4 || vLines.length !== 4 || !Element.prototype.animate) return finish();

    const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const EASE_GROW = 'cubic-bezier(0.76, 0, 0.24, 1)';
    const EASE_SNAP = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
    const MIN_LOADER_MS = 1300;
    const MAX_LOADER_MS = 4000;

    // Screen → local units (the hero frame is scaled by --grid-scale).
    const ratio = panel.getBoundingClientRect().width / panel.offsetWidth || 1;
    const unit = corners[0] ? corners[0].offsetWidth : 30;
    const pc = centre(panel);

    // Miniature grid: rulers at ±1.5 and ±0.5 units from the panel centre.
    const STEPS = [-1.5, -0.5, 0.5, 1.5];
    const offset = new Map();
    hLines.forEach((el, i) => offset.set(el, `0px ${(pc.y + STEPS[i] * unit * ratio - centre(el).y) / ratio}px`));
    vLines.forEach((el, i) => offset.set(el, `${(pc.x + STEPS[i] * unit * ratio - centre(el).x) / ratio}px 0px`));
    // Corners fill the corner cells, one unit out from the centre on each axis.
    corners.forEach((el) => {
        const c = centre(el);
        const sx = Math.sign(c.x - pc.x);
        const sy = Math.sign(c.y - pc.y);
        offset.set(el, `${(pc.x + sx * unit * ratio - c.x) / ratio}px ${(pc.y + sy * unit * ratio - c.y) / ratio}px`);
    });
    const miniScale = `${unit / panel.offsetWidth} ${unit / panel.offsetHeight}`;

    // Loader rulers are short (RULER_UNITS long), scaled about the grid centre.
    // (Measured from each line's centre: the lines start scaled to 0 in CSS.)
    const RULER_UNITS = 8;
    const shortH = Math.min(1, (RULER_UNITS * unit) / hLines[0].offsetWidth);
    const shortV = Math.min(1, (RULER_UNITS * unit) / vLines[0].offsetHeight);
    const lineScale = new Map();
    hLines.forEach((el) => {
        el.style.transformOrigin = `${el.offsetWidth / 2 + (pc.x - centre(el).x) / ratio}px 50%`;
        lineScale.set(el, `${shortH} 1`);
    });
    vLines.forEach((el) => {
        el.style.transformOrigin = `50% ${el.offsetHeight / 2 + (pc.y - centre(el).y) / ratio}px`;
        lineScale.set(el, `1 ${shortV}`);
    });

    // ---- Loader --------------------------------------------------------------
    [...hLines, ...vLines, ...corners].forEach((el) => {
        el.style.translate = offset.get(el);
        el.style.opacity = '1';
        el.style.scale = lineScale.get(el) || '1';
    });
    panel.style.opacity = '1';
    panel.style.scale = miniScale;
    root.classList.add('hero-intro--loading');

    // Draw in: rulers extend out from the grid, then the cells fill.
    hLines.forEach((el, i) => el.animate([{ scale: '0 1' }, { scale: lineScale.get(el) }], {
        duration: 900, delay: i * 50, easing: EASE_OUT, fill: 'backwards'
    }));
    vLines.forEach((el, i) => el.animate([{ scale: '1 0' }, { scale: lineScale.get(el) }], {
        duration: 900, delay: 100 + i * 50, easing: EASE_OUT, fill: 'backwards'
    }));
    corners.forEach((el, i) => el.animate([{ scale: '0' }, { scale: '1' }], {
        duration: 380, delay: 450 + i * 50, easing: EASE_SNAP, fill: 'backwards'
    }));
    panel.animate([{ scale: '0' }, { scale: miniScale }], { duration: 420, delay: 650, easing: EASE_SNAP, fill: 'backwards' });

    // ---- Sound ---------------------------------------------------------------
    const sound = window.PortfolioSound;
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    if (sound) {
        // A tick as each ruler starts drawing, a thud as the centre pixel lands.
        [...hLines.map((_, i) => i * 50), ...vLines.map((_, i) => 100 + i * 50)]
            .sort((a, b) => a - b)
            .forEach((ms, i) => at(ms, () => sound.tick({ volume: 0.5, pitch: 0.9 + i * 0.04 })));
        at(700, () => sound.thud({ volume: 0.6, pitch: 1.2, force: true }));
        // Then a quiet clock tick, in time with the marching dashes.
        let n = 0;
        at(1050, () => {
            const clock = setInterval(() => sound.tick({ volume: 0.25, pitch: n++ % 2 ? 0.8 : 0.95 }), 700);
            timers.push(clock);
        });
    }

    // While loading: the dashes march.
    const loops = [
        ...hLines.map((el) => el.animate([{ backgroundPosition: '0 0' }, { backgroundPosition: '6px 0' }], { duration: 700, iterations: Infinity })),
        ...vLines.map((el) => el.animate([{ backgroundPosition: '0 0' }, { backgroundPosition: '0 6px' }], { duration: 700, iterations: Infinity }))
    ];

    // ---- Wait for the page ---------------------------------------------------
    const loaded = new Promise((resolve) => {
        if (document.readyState === 'complete') resolve();
        else window.addEventListener('load', resolve, { once: true });
    });
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    const minTime = new Promise((r) => setTimeout(r, MIN_LOADER_MS));
    const maxTime = new Promise((r) => setTimeout(r, MAX_LOADER_MS));
    Promise.race([Promise.all([loaded, fonts, minTime]), maxTime]).then(morph);

    // ---- Morph into the hero -------------------------------------------------
    function morph() {
        loops.forEach((a) => a.cancel());
        timers.forEach((t) => { clearTimeout(t); clearInterval(t); });

        // Drop the intro's hidden states and inline loader styles; each
        // animation below holds its own starting frame (fill: backwards).
        // All synchronous, so nothing paints in between.
        root.classList.remove('hero-intro', 'hero-intro--loading');
        root.classList.add('hero-intro--morph');
        [...hLines, ...vLines, ...corners, panel].forEach((el) => {
            el.style.translate = '';
            el.style.opacity = '';
            el.style.scale = '';
        });
        const pixelOpacity = pixels.map((px) => getComputedStyle(px).opacity);

        const anims = [];
        const run = (el, keyframes, opts) => {
            if (!el) return;
            const a = el.animate(keyframes, { fill: 'backwards', easing: EASE_OUT, ...opts });
            anims.push(a.finished.catch(() => {}));
        };

        // 1. Rulers spread out and grow to full length; the pixel grows with
        //    them into the panel.
        const GROW_MS = 1150;
        [...hLines, ...vLines].forEach((el) => run(el, [
            { translate: offset.get(el), scale: lineScale.get(el) },
            { translate: '0px 0px', scale: '1 1' }
        ], { duration: GROW_MS, easing: EASE_GROW }));
        corners.forEach((el) => run(el, [
            { translate: offset.get(el) },
            { translate: '0px 0px' }
        ], { duration: GROW_MS, easing: EASE_GROW }));
        run(panel, [
            { scale: miniScale },
            { scale: '1 1' }
        ], { duration: GROW_MS, easing: EASE_GROW });
        if (sound) {
            sound.whoosh({ volume: 0.7, duration: GROW_MS / 1000 });
            setTimeout(() => sound.thud({ volume: 0.9, pitch: 0.8, force: true }), GROW_MS - 60);
        }

        // 2. Copy rises in only after the container has fully settled — the
        //    block stays empty while it is a pixel and while it grows.
        const SETTLED = GROW_MS + 120;
        run(tag, [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 600, delay: SETTLED });
        headlineLines.forEach((el, i) => run(el, [
            { opacity: 0, translate: '0 18px', filter: 'blur(6px)' },
            { opacity: 1, translate: '0 0', filter: 'blur(0px)' }
        ], { duration: 650, delay: SETTLED + 80 + i * 80 }));

        // 3. Stickers, stamp, credit and nav settle in.
        stickers.forEach((el, i) => run(el, [
            { opacity: 0, translate: '0 -24px', scale: '0.7' },
            { opacity: 1, translate: '0 0', scale: '1' }
        ], { duration: 700, delay: SETTLED + 300 + i * 90, easing: EASE_SNAP }));
        run(stamp, [
            { opacity: 0, translate: '40px 60px', rotate: '10deg' },
            { opacity: 1, translate: '0 0', rotate: '0deg' }
        ], { duration: 900, delay: SETTLED + 400 });
        run(credit, [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 600, delay: SETTLED + 550 });
        $('[data-site-header], .hero-v2__dappled, .hero-v2__moonlight').forEach((el) =>
            run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: SETTLED + 300 }));

        // 4. Colour pixels flicker on once, in place, in a loose random order.
        //    Each one rings a bell note; notes rise in the order they light up,
        //    so together they play a little jingle.
        const delays = pixels.map(() => SETTLED + 700 + Math.random() * 450);
        const order = delays.map((d, i) => i).sort((a, b) => delays[a] - delays[b]);
        pixels.forEach((px, i) => {
            const o = Number(pixelOpacity[i]) || 1;
            const delay = delays[i];
            // Spread across the 8-note scale so the run always rises.
            const step = Math.round((order.indexOf(i) / Math.max(1, pixels.length - 1)) * 7);
            if (sound) setTimeout(() => sound.chime({ volume: 0.4, step }), delay + 130);
            run(px, [
                { opacity: 0, offset: 0 },
                { opacity: o, offset: 0.25 },
                { opacity: o * 0.15, offset: 0.4 },
                { opacity: o, offset: 0.55 },
                { opacity: o * 0.5, offset: 0.68 },
                { opacity: o, offset: 1 }
            ], { duration: 520, delay, easing: 'linear' });
        });

        Promise.all(anims).then(finish);
    }

    function finish() {
        [...hLines, ...vLines].forEach((el) => { el.style.transformOrigin = ''; });
        root.classList.remove('hero-intro', 'hero-intro--loading', 'hero-intro--morph');
        root.classList.add('hero-intro-played');
        try { sessionStorage.setItem('hero-intro-seen', '1'); } catch (_) {}
        window.dispatchEvent(new Event('hero-intro:done'));
    }
})();
