// Pins the work section and maps vertical scroll to horizontal track travel.
(function () {
    const section = document.querySelector('.work-carousel-section');
    const wall = document.getElementById('work-wall');
    const track = wall && wall.querySelector('.work-track');
    if (!section || !track) return;

    let travel = 0;
    let pinTop = 0;

    const title = section.querySelector('.projects-title');

    function measure() {
        if (title) track.style.setProperty('--work-track-inset', `${title.getBoundingClientRect().left}px`);
        travel = Math.max(0, track.scrollWidth - wall.clientWidth);
        const pin = section.firstElementChild;
        const pinH = pin.offsetHeight;
        pinTop = Math.max(0, (window.innerHeight - pinH) / 2);
        section.style.setProperty('--work-pin-top', `${pinTop}px`);
        section.style.height = `${pinH + travel}px`;
        update();
    }

    // Scroll sound: a soft marimba note every quarter card of travel, walking
    // up a pentatonic scale as the cards move left (and back down when
    // scrolling back), plus a gentle two-note chord each time a whole card
    // passes (asset/scroll-sound.js).
    const DETENTS_PER_CARD = 4;
    let lastDetent = null;

    function playDetent(x) {
        const cards = track.children;
        if (cards.length < 2 || !window.PortfolioSound) return;
        const pitch = cards[1].offsetLeft - cards[0].offsetLeft;
        if (!pitch) return;
        const detent = Math.floor((x / pitch) * DETENTS_PER_CARD);
        if (lastDetent !== null && detent !== lastDetent) {
            const onCard = detent % DETENTS_PER_CARD === 0;
            window.PortfolioSound.marimba(onCard
                ? { volume: 0.9, step: detent, chord: true }
                : { volume: 0.45, step: detent });
        }
        lastDetent = detent;
    }

    function update() {
        const top = section.getBoundingClientRect().top;
        const progress = travel ? Math.min(1, Math.max(0, (pinTop - top) / travel)) : 0;
        track.style.transform = `translate3d(${-progress * travel}px, 0, 0)`;
        playDetent(progress * travel);
        window.dispatchEvent(new Event('work-carousel:move'));
    }

    let ticking = false;
    window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => { ticking = false; update(); });
    }, { passive: true });
    // --- Scroll gate -------------------------------------------------------
    // When a scroll would carry the page past the carousel's start (or end),
    // its target is redirected to that point, so the page eases in and settles
    // there instead of stopping abruptly. The next scroll continues. A new
    // scroll is input after a short gap, or a fresh trackpad swipe (delta jumps
    // up while inertia was decaying).
    const lenis = window.lenis;
    const GAP_MS = 160;
    const MIN_HOLD_MS = 300;
    const SETTLE_LERP = 0.09;
    let gateY = null;          // doc Y we're settling at, or null
    let heldAt = 0;
    let releasedY = null;      // boundary just released, so we don't re-catch it
    let lastInputAt = 0;
    let lastDelta = 0;

    function boundaries() {
        const start = window.scrollY + section.getBoundingClientRect().top - pinTop;
        return [start, start + travel];
    }

    function settle() {
        if (lenis.targetScroll !== gateY) lenis.scrollTo(gateY, { lerp: SETTLE_LERP });
    }

    function hold(y) {
        gateY = y;
        heldAt = performance.now();
        settle();
        if (window.__wcDebug) console.log('[work-carousel] hold', Math.round(y));
    }

    function release() {
        releasedY = gateY;
        gateY = null;
        if (window.__wcDebug) console.log('[work-carousel] release', Math.round(releasedY));
    }

    function checkGate() {
        if (gateY !== null || travel <= 0) return;
        const from = lenis.animatedScroll;
        const to = lenis.targetScroll;
        for (const b of boundaries()) {
            const crosses = (from < b - 1 && to > b) || (from > b + 1 && to < b);
            if (crosses && (releasedY === null || Math.abs(releasedY - b) > 2)) {
                hold(b);
                return;
            }
        }
        // Re-arm a released boundary once we've moved well away from it.
        if (releasedY !== null && Math.abs(from - releasedY) > 80) releasedY = null;
    }

    // Runs after Lenis' own wheel handler has moved its target.
    function onInput(e) {
        const now = performance.now();
        const delta = Math.abs((e && e.deltaY) || 0);
        if (gateY !== null && now - heldAt > MIN_HOLD_MS) {
            const newGesture = now - lastInputAt > GAP_MS || delta > lastDelta * 1.5 + 4;
            if (newGesture) release();
        }
        lastInputAt = now;
        lastDelta = delta;
        if (gateY !== null) settle();
        else checkGate();
    }

    if (lenis) {
        lenis.on('scroll', () => {
            if (gateY !== null) settle();
            else checkGate();
        });
        window.addEventListener('wheel', onInput, { passive: true });
        window.addEventListener('touchstart', onInput, { passive: true });
        window.addEventListener('keydown', (e) => {
            if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) onInput(null);
        });
    }

    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    measure();
})();
