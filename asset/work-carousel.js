// Pins the work section and maps vertical scroll to the card carousel.
//
// The cards arrive as a row of small cards under the section title. Scrolling
// on then plays these phases while the section stays pinned:
//   1. intro: the title steps aside and the first card grows to the right
//      from where it sits (its left edge stays put);
//   2. a short pause, with a soft scroll stop, so the big card can settle;
//   3. travel: the cards move right → left; whichever card is in focus is
//      big, its neighbours sit beside it at their small size, tilted so the
//      row curves around the viewer (concave). Middle cards are big at the centre of the screen; the first is
//      big against the left margin, the last against the right margin;
//   4. another short pause, then the outro: the last card shrinks back to the
//      plain row (its right edge stays put) and the page moves on.
// Scrolling back up plays the same thing in reverse.
//
// Scroll decides WHERE the cards are and WHICH card is the big one. The
// growing and shrinking itself runs on its own clock, like a container
// transform: once triggered it always plays through with the same duration
// and the same "emphasized" ease (quick start, long soft landing), however
// fast or unevenly the page is being scrolled.
//
// Hooks for later per-card animations: the centred card gets `.is-focused`,
// and after it has been held there for DWELL_MS it also gets `.is-dwelling`
// and a `work-card:dwell` event (bubbles, detail: { card, index }).
//
// On phones (screens up to LIST_MAX_WIDTH wide) none of the above happens.
// The cards are a plain list, one under the other (layout: "Work cards on
// phones" in style.css): no pin, no growing or shrinking, no tilt, no sound.
// Every card shows its details all the time (`.is-focused`), and while a card
// is on screen it is `.is-dwelling`, so its coded animation
// (asset/work-prototypes.js) plays by itself.
(function () {
    const section = document.querySelector('.work-carousel-section');
    const wall = document.getElementById('work-wall');
    const track = wall && wall.querySelector('.work-track');
    if (!section || !track) return;

    const pin = section.firstElementChild;
    const title = section.querySelector('.projects-title');
    const header = section.querySelector('.projects-header');
    const cards = Array.from(track.children);

    const BIG_MAX_VW = 0.72;        // big card: at most this share of the screen width…
    const BIG_MAX_VW_MOBILE = 0.92;
    const BIG_MARGIN_Y = 44;        // …and at least this much clear space above and below it
    const INTRO_VH = 0.45;          // scroll distance of the intro / outro, in screen heights
    const PAUSE_VH = 0.14;          // scroll distance where nothing moves, after intro / before outro
    const STEP_RATIO = 0.8;         // scroll per card, relative to the distance it moves
    const TILT_DEG = 16;            // how far the side cards turn, curving the row around the viewer
    const TILT_PERSPECTIVE = 1200;  // px; smaller = stronger perspective
    const DWELL_MS = 900;
    const GROW_MS = 800;            // plain row → big card (intro, and outro in reverse)
    const SHRINK_MS = 620;          // big card → plain row
    const HANDOFF_MS = 700;         // "big" passing from one card to the next
    const TRIGGER = 0.1;            // share of the intro distance scrolled before it plays
    const SIDE_OPACITY = 0.5;       // how solid the cards beside the big one are (1 = fully solid)
    const SIDE_BLUR_ON = false;     // blur the cards beside the big one. Off for now; set to true to bring it back
    const SIDE_BLUR_FADE = 28;      // px the side blur takes to fade out above and below the cards
    const SIDE_BLUR_SOFTEN = 260;   // px wider the sharp → blurred fade gets while cards swap
    const SIDE_BLUR_EDGE = 24;      // px the side blur reaches past the outermost card, fading out
    // Paper feel: while the row is moving each card behaves like a loose sheet
    // rather than a rigid board. It leans into the motion, tips its leading
    // edge up, lifts a little and trails behind, then settles with a soft
    // overshoot when the row stops. All sized for the row at full speed.
    const PAPER_SPEED = 2.4;        // cards per second that counts as full speed
    const PAPER_LEAN = 7;           // deg the card turns away from the direction of travel
    const PAPER_ROLL = 1.8;         // deg the leading edge tips up
    const PAPER_LIFT = 12;          // px the card rises
    const PAPER_LAG = 28;           // px a card trails, per card away from the focus
    const PAPER_BOUNCE = 8.5;       // how fast it springs back (higher = quicker, tighter)
    const PAPER_DAMPING = 0.42;     // below 1 it overshoots and flutters; 1 = no overshoot
    const FOCUS_STICK = 0.56;       // a card stays the big one until the focus is this far past it
    const LIST_MAX_WIDTH = 768;     // up to this screen width the cards are a plain vertical list (keep equal to the CSS)
    const LIST_PLAY_AT = 0.35;      // list: a card's animation starts once this share of the card is on screen

    let travel = 0;                 // total pinned scroll distance, all phases
    let pinTop = 0;
    let introPx = 0;
    let pausePx = 0;
    let stepPx = 0;
    let endShift = 0;               // how far the plain row sits to the left at the end
    let cardW = 0;
    let gap = 0;
    let bigScale = 1;
    let cardH0 = 0;                 // card height in the plain row
    let liftY = 0;                  // row centre → centre of the space below the navbar
    let viewW = 0;
    let naturalX = [];              // card centres in the plain row layout

    const clamp01 = (v) => Math.min(1, Math.max(0, v));

    // CSS-style cubic-bezier(x1, y1, x2, y2) as a function of time 0…1.
    function cubicBezier(x1, y1, x2, y2) {
        const at = (a, b, t) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
        const slope = (a, b, t) => 3 * a * (1 - t) * (1 - 3 * t) + 3 * b * t * (2 - 3 * t) + 3 * t * t;
        return (x) => {
            if (x <= 0) return 0;
            if (x >= 1) return 1;
            let t = x;
            for (let i = 0; i < 8; i++) {
                const dx = at(x1, x2, t) - x;
                const d = slope(x1, x2, t);
                if (Math.abs(dx) < 1e-5 || Math.abs(d) < 1e-6) break;
                t = Math.min(1, Math.max(0, t - dx / d));
            }
            return at(y1, y2, t);
        };
    }
    // Material's "emphasized" curve, the one container transforms use.
    const emphasized = cubicBezier(0.2, 0, 0, 1);

    // A value that eases to its target over time. Retargeting mid-way starts
    // again from wherever it is, for a time in proportion to what is left.
    function makeTween(value) {
        return { value, target: value, from: value, start: 0, dur: 0, active: false };
    }
    function tweenTo(tw, target, ms, animate) {
        if (!animate) {
            tw.value = tw.target = target;
            tw.active = false;
            return;
        }
        if (target === tw.target) return;
        tw.from = tw.value;
        tw.target = target;
        tw.start = performance.now();
        tw.dur = Math.max(1, ms * Math.abs(target - tw.value));
        tw.active = true;
    }
    function tweenStep(tw, now) {
        if (!tw.active) return false;
        const t = clamp01((now - tw.start) / tw.dur);
        tw.value = tw.from + (tw.target - tw.from) * emphasized(t);
        if (t >= 1) tw.active = false;
        return true;
    }

    // --- Phone list ---------------------------------------------------------
    const listQuery = window.matchMedia ? window.matchMedia(`(max-width: ${LIST_MAX_WIDTH}px)`) : null;
    let listMode = false;
    let listWatcher = null;

    function setDwelling(card, on) {
        if (card.classList.contains('is-dwelling') === on) return;
        card.classList.toggle('is-dwelling', on);
        if (on) {
            card.dispatchEvent(new CustomEvent('work-card:dwell', {
                bubbles: true,
                detail: { card, index: cards.indexOf(card) },
            }));
        }
    }

    function enterList() {
        listMode = true;
        wall.classList.add('is-list');
        // Undo everything the carousel sets, so the CSS list layout is all
        // that is left.
        cancelAnimationFrame(animRaf);
        animRaf = 0;
        clearTimeout(dwellTimer);
        clearTimeout(snapTimer);
        focusIndex = -1;
        landPending = -1;
        gateY = null;
        travel = 0;
        stepPx = 0;
        section.style.height = '';
        section.style.marginTop = '';
        section.style.marginBottom = '';
        section.style.removeProperty('--work-pin-top');
        wall.style.removeProperty('--work-canvas-top');
        wall.style.removeProperty('--work-canvas-h');
        if (header) {
            header.style.opacity = '';
            header.style.transform = '';
        }
        cards.forEach((card) => {
            card.style.removeProperty('transform');
            card.style.opacity = '';
            card.style.setProperty('--work-card-scale', '1');
            // A card at rest, for asset/work-shader.js.
            card.__workPose = { tx: 0, ty: 0, scale: 1, opacity: 1, tilt: 0, roll: 0, perspective: TILT_PERSPECTIVE };
            card.classList.add('is-focused');
        });
        if (typeof IntersectionObserver === 'function') {
            listWatcher = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) setDwelling(entry.target, false);
                    else if (entry.intersectionRatio >= LIST_PLAY_AT) setDwelling(entry.target, true);
                });
            }, { threshold: [0, LIST_PLAY_AT] });
            cards.forEach((card) => listWatcher.observe(card));
        } else {
            cards.forEach((card) => setDwelling(card, true));
        }
        window.dispatchEvent(new Event('work-carousel:move'));
    }

    function leaveList() {
        listMode = false;
        wall.classList.remove('is-list');
        if (listWatcher) listWatcher.disconnect();
        listWatcher = null;
        cards.forEach((card) => card.classList.remove('is-focused', 'is-dwelling'));
    }

    function measure() {
        const wantList = !!(listQuery && listQuery.matches);
        if (wantList) {
            if (!listMode) enterList();
            return;
        }
        if (listMode) leaveList();

        if (title) track.style.setProperty('--work-track-inset', `${title.getBoundingClientRect().left}px`);
        if (!cards.length) return;

        const pinH = pin.offsetHeight;
        // Layout viewport height: matches the CSS 100svh the pin is sized with.
        const viewH = document.documentElement.clientHeight || window.innerHeight;
        viewW = wall.clientWidth;
        cardW = cards[0].offsetWidth;
        const cardH = cards[0].offsetHeight;
        gap = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft - cardW : 0;
        cardH0 = cardH;
        naturalX = cards.map((c) => track.offsetLeft + c.offsetLeft + c.offsetWidth / 2);

        const maxW = viewW * (viewW <= 768 ? BIG_MAX_VW_MOBILE : BIG_MAX_VW);
        // The fixed navbar covers the top of the screen, so the big card is
        // sized and centred in the space below it (measured from the real bar).
        const navEl = document.querySelector('.navbar__pill') || document.querySelector('.navbar');
        const areaTop = navEl ? Math.max(0, Math.min(viewH / 3, navEl.getBoundingClientRect().bottom)) : 0;
        const maxH = Math.max(cardH, viewH - areaTop - BIG_MARGIN_Y * 2);
        bigScale = Math.max(1, Math.min(maxW / cardW, maxH / cardH));

        // Layout rects: transforms on the cards don't move the wall itself.
        const wallRect = wall.getBoundingClientRect();
        const pinRect = pin.getBoundingClientRect();
        const pinnedTop = Math.max(0, (viewH - pinH) / 2);
        liftY = (areaTop + viewH) / 2 - pinnedTop - (wallRect.top - pinRect.top + wallRect.height / 2);
        // The WebGL card canvas covers the whole pinned area, so a big card
        // is never cut off at the edge of the row.
        wall.style.setProperty('--work-canvas-top', `${pinRect.top - wallRect.top}px`);
        wall.style.setProperty('--work-canvas-h', `${pinH}px`);

        introPx = Math.round(viewH * INTRO_VH);
        pausePx = Math.round(viewH * PAUSE_VH);
        stepPx = Math.round((cardW * (1 + bigScale) / 2 + gap) * STEP_RATIO);
        // At the end the plain row rests with the last card's right edge on
        // the right edge of the section's content column (the same line the
        // "beyond the pixels" box below ends on).
        const column = wall.parentElement ? wall.parentElement.getBoundingClientRect() : wallRect;
        const lastRight = naturalX[cards.length - 1] + cardW / 2;
        endShift = Math.max(0, lastRight - (column.right - wallRect.left));
        travel = (introPx + pausePx) * 2 + stepPx * (cards.length - 1);

        pinTop = Math.max(0, (viewH - pinH) / 2);
        section.style.setProperty('--work-pin-top', `${pinTop}px`);
        section.style.height = `${pinH + travel}px`;

        // The pin is a full screen tall with the row centred in it, which
        // leaves empty space above the title and below the cards. Pull the
        // neighbouring sections back in over that space, so the gaps before
        // and after the work section are the same as when the pin was only as
        // tall as its content (ROW_PAD on each side).
        const offsetIn = (el) => {
            let y = 0;
            for (let node = el; node && node !== pin; node = node.offsetParent) y += node.offsetTop;
            return y;
        };
        const rowPad = Math.min(40, Math.max(24, viewW * 0.03));
        const rowTop = offsetIn(header || wall);
        const rowBottom = offsetIn(wall) + wall.offsetHeight;
        section.style.marginTop = `${-Math.max(0, rowTop - rowPad)}px`;
        section.style.marginBottom = `${-Math.max(0, pinH - rowBottom - rowPad)}px`;
        lastQ = null;   // layout changed: re-evaluate from scratch, without animating
        update();
    }

    // Sound, like haptics you can hear (asset/scroll-sound.js). Two beats per
    // card, the way a physical detent feels:
    //   - a light tick the moment "big" passes to another card (it lets go),
    //     with a short breath of air for the movement
    //   - a firm knock when that card has finished growing and sits in place
    //     (it lands and locks in). Cards you scroll straight past never land,
    //     so they only tick.
    let focusIndex = -1;
    let dwellTimer = 0;
    let landPending = -1;           // card that has taken the centre but not landed yet

    function playRelease() {
        const sound = window.PortfolioSound;
        if (!sound || !sound.haptic) return;
        // weight 0.55: only a little higher than the knock that follows, so
        // the pair reads as a soft "one, two" and not "high, low".
        sound.haptic({ volume: 1.2, weight: 0.55 });
        sound.whoosh({ volume: 0.25, duration: 0.32 });
    }

    function playLand() {
        const sound = window.PortfolioSound;
        if (sound && sound.haptic) sound.haptic({ volume: 2.1, weight: 1 });
    }

    function setFocus(index) {
        if (index === focusIndex) return;
        clearTimeout(dwellTimer);
        cards.forEach((c, i) => {
            c.classList.toggle('is-focused', i === index);
            c.classList.remove('is-dwelling');
        });
        const hadFocus = focusIndex >= 0;
        focusIndex = index;
        landPending = index;
        // Leaving the carousel (the big card shrinks back into the row): one
        // light tick. Entering it or changing card: tick now, knock on landing.
        if (index < 0) {
            if (hadFocus) playRelease();
            return;
        }
        playRelease();
        dwellTimer = setTimeout(() => {
            const card = cards[index];
            if (focusIndex !== index || !card) return;
            card.classList.add('is-dwelling');
            card.dispatchEvent(new CustomEvent('work-card:dwell', { bubbles: true, detail: { card, index } }));
        }, DWELL_MS);
    }

    // Where the centre of the card in focus sits on screen: always the centre
    // of the screen, for every card including the first and the last.
    function anchorX() {
        return viewW / 2;
    }

    // Two blur bands over the card row, one per side (styles: .work-side-blur
    // in style.css). They blur whatever is behind them, so the side cards go
    // out of focus as a whole: mockup, background and edges together.
    const sideBlur = !SIDE_BLUR_ON ? null : (() => {
        const make = (side) => {
            const el = document.createElement('div');
            el.className = `work-side-blur work-side-blur--${side}`;
            el.setAttribute('aria-hidden', 'true');
            wall.appendChild(el);
            return el;
        };
        return { left: make('left'), right: make('right') };
    })();

    // --- State that eases over time ---------------------------------------
    // expand: 0 = plain row, 1 = carousel with a big card.
    // sides[i]: which side of the big card this card is on: -1 left, 0 it IS
    // the big card, +1 right. Size and tilt both come from it, so "big"
    // passes from one card to the next as one motion.
    const expand = makeTween(0);
    const sides = cards.map(() => makeTween(1));
    let bigIndex = 0;               // the card that is (or is becoming) the big one
    let lastQ = null;
    let animRaf = 0;

    // Paper feel: one small spring per card and per kind of movement. Each
    // sheet is tuned a little differently so the cards don't move in unison.
    const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const makeSpring = () => ({ x: 0, v: 0 });
    const paper = cards.map((_, i) => ({
        lean: makeSpring(),
        roll: makeSpring(),
        lift: makeSpring(),
        lag: makeSpring(),
        freq: PAPER_BOUNCE + ((i * 37) % 5) * 0.5,
        damp: PAPER_DAMPING + ((i * 53) % 4) * 0.035,
        vary: 0.8 + ((i * 29) % 5) * 0.1,
    }));
    let rowSpeed = 0;               // cards per second, smoothed; + = cards moving left
    let lastP = null;
    let lastFrameAt = 0;

    function stepSpring(spring, target, freq, damp, dt) {
        const k = freq * freq;
        const c = 2 * damp * freq;
        const h = dt / 2;
        for (let i = 0; i < 2; i++) {
            spring.v += (-k * (spring.x - target) - c * spring.v) * h;
            spring.x += spring.v * h;
        }
        return Math.abs(spring.v) > 0.02 || Math.abs(spring.x - target) > 0.02;
    }

    function stepPaper(now) {
        const dt = lastFrameAt ? Math.min(0.05, (now - lastFrameAt) / 1000) : 1 / 60;
        lastFrameAt = now;
        const p = focusPoint(scrolled());
        const raw = lastP === null || dt <= 0 ? 0 : (p - lastP) / dt;
        lastP = p;
        rowSpeed += (raw - rowSpeed) * (1 - Math.exp(-dt / 0.09));
        const v = reduceMotion ? 0 : Math.max(-1, Math.min(1, rowSpeed / PAPER_SPEED)) * expand.value;
        let moving = Math.abs(rowSpeed) > 0.003;
        paper.forEach((sheet, i) => {
            const { freq, damp, vary } = sheet;
            // Cards ahead of the focus trail behind, cards past it run on:
            // the row stretches while it moves and gathers as it stops.
            const away = Math.max(-2, Math.min(2, i - p));
            moving = stepSpring(sheet.lean, -PAPER_LEAN * v * vary, freq, damp, dt) || moving;
            moving = stepSpring(sheet.roll, PAPER_ROLL * v * vary, freq * 0.9, damp, dt) || moving;
            moving = stepSpring(sheet.lift, -PAPER_LIFT * Math.abs(v) * vary, freq * 0.8, damp, dt) || moving;
            moving = stepSpring(sheet.lag, PAPER_LAG * v * away, freq * 0.85, damp + 0.1, dt) || moving;
        });
        return moving;
    }

    function animate(now) {
        animRaf = 0;
        if (listMode) return;
        let running = tweenStep(expand, now);
        sides.forEach((tw) => { running = tweenStep(tw, now) || running; });
        running = stepPaper(now) || running;
        render();
        if (running) animRaf = requestAnimationFrame(animate);
        else lastFrameAt = 0;
    }

    // Runs the frame loop; it stops by itself once everything has settled.
    function kick() {
        if (!animRaf) animRaf = requestAnimationFrame(animate);
    }

    // Scroll distance into the pinned stretch, 0 … travel.
    function scrolled() {
        return Math.min(travel, Math.max(0, pinTop - section.getBoundingClientRect().top));
    }

    // Focus point along the row, in cards: 0 = first card … n-1 = last card.
    function focusPoint(q) {
        const n = cards.length;
        return stepPx ? Math.min(n - 1, Math.max(0, (q - introPx - pausePx) / stepPx)) : 0;
    }

    // Reads the scroll position and decides what should be big.
    function update() {
        if (!cards.length || listMode) return;
        const q = scrolled();
        const p = focusPoint(q);
        const first = lastQ === null;

        // Row ↔ carousel.
        if (first) {
            tweenTo(expand, q > introPx / 2 && q < travel - introPx / 2 ? 1 : 0, 0, false);
        } else {
            const dq = q - lastQ;
            const fromEnd = travel - q;
            let target = expand.target;
            if (q <= 0 || q >= travel) target = 0;
            else if (q >= introPx && fromEnd >= introPx) target = 1;
            else if (q < introPx) {
                // Start of the carousel: grow once scrolling down has begun,
                // shrink once scrolling back up has begun.
                if (dq > 0 && q > introPx * TRIGGER) target = 1;
                else if (dq < 0 && q < introPx * (1 - TRIGGER)) target = 0;
            } else {
                // End of the carousel, mirrored.
                if (dq > 0 && fromEnd < introPx * (1 - TRIGGER)) target = 0;
                else if (dq < 0 && fromEnd > introPx * TRIGGER) target = 1;
            }
            tweenTo(expand, target, target ? GROW_MS : SHRINK_MS, true);
        }

        // Which card is the big one. It keeps the role until the focus point
        // is clearly past it, so it doesn't flicker at the half-way mark.
        if (first || Math.abs(p - bigIndex) > FOCUS_STICK) bigIndex = Math.round(p);
        sides.forEach((tw, i) => tweenTo(tw, Math.sign(i - bigIndex), HANDOFF_MS, !first));

        lastQ = q;
        if (first) lastP = null;
        if (!animRaf) render();
        kick();
    }

    function render() {
        if (!cards.length || listMode) return;
        const q = scrolled();
        const n = cards.length;
        const open = expand.value;
        const p = focusPoint(q);
        // The plain row the cards grow out of: at its start position in the
        // first half of the carousel, slid fully to the left in the second.
        const rowShift = q > travel / 2 ? endShift : 0;

        // Size of each card: the big one, or small beside it.
        const scales = sides.map((tw) => 1 + (bigScale - 1) * open * (1 - Math.min(1, Math.abs(tw.value))));

        // Lay the scaled cards out side by side, then slide the row so the
        // focus point sits at its anchor.
        const xs = [0];
        for (let i = 1; i < n; i++) {
            xs[i] = xs[i - 1] + cardW * (scales[i - 1] + scales[i]) / 2 + gap;
        }
        const k = Math.min(n - 1, Math.floor(p));
        const next = Math.min(n - 1, k + 1);
        const focusX = xs[k] + (xs[next] - xs[k]) * (p - k);
        const anchor = anchorX(p, n);

        let sharpL = 0;
        let sharpR = 0;
        // Outer edges of the whole row of cards, so the side blur only covers
        // cards, never the empty page beside the first or last one.
        let rowL = Infinity;
        let rowR = -Infinity;
        let sharpWeight = 0;
        let sharpPeak = 0;
        cards.forEach((card, i) => {
            const row = naturalX[i] - rowShift;
            const focused = anchor + xs[i] - focusX;
            const sheet = paper[i];
            const tx = row + (focused - row) * open - naturalX[i] + sheet.lag.x;
            const ty = liftY * open + sheet.lift.x;
            // Side cards curve around the viewer (concave): the edge next to
            // the big card falls back, the far edge comes forward and looks
            // taller, like the inside of a curved wall. Flip the sign for a
            // convex row that bulges towards the viewer instead.
            const side = Math.max(-1, Math.min(1, sides[i].value));
            const tilt = -TILT_DEG * side * open + sheet.lean.x;
            const roll = sheet.roll.x;
            // The sharp window follows whichever card is the big one; while
            // "big" passes from one card to the next it slides between them.
            const weight = 1 - Math.abs(side);
            const centre = naturalX[i] + tx;
            const half = cardW * scales[i] / 2;
            sharpL += (centre - half) * weight;
            sharpR += (centre + half) * weight;
            rowL = Math.min(rowL, centre - half);
            rowR = Math.max(rowR, centre + half);
            sharpWeight += weight;
            sharpPeak = Math.max(sharpPeak, weight);
            // Read by asset/work-shader.js so the WebGL background takes the
            // same shape as the card.
            // Cards beside the big one are faded back; the big one is solid.
            const opacity = 1 - (1 - SIDE_OPACITY) * open * Math.abs(side);
            card.style.opacity = opacity.toFixed(3);
            card.__workPose = {
                tx, ty, scale: scales[i], opacity,
                tilt: tilt * Math.PI / 180,
                roll: roll * Math.PI / 180,
                perspective: TILT_PERSPECTIVE,
            };
            // Lets things inside the card (the project details bubbles) undo
            // the card's scale and stay one size on screen.
            card.style.setProperty('--work-card-scale', scales[i].toFixed(4));
            // 'important': an older rule in style.css pins the cards' transform
            // to none below 1280px wide.
            card.style.setProperty(
                'transform',
                `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${roll.toFixed(3)}deg) perspective(${TILT_PERSPECTIVE}px) rotateY(${tilt.toFixed(3)}deg) scale(${scales[i].toFixed(4)})`,
                'important'
            );
        });

        // The card that took the centre has (all but) finished growing: it
        // lands. A little before the very end of the ease, where the movement
        // has visibly stopped.
        if (landPending >= 0 && sides[landPending] && open > 0.94 && Math.abs(sides[landPending].value) < 0.05) {
            landPending = -1;
            playLand();
        }

        // Side blur: everything left and right of the sharp window is out of
        // focus, whole cards including their edges. It fades in with the
        // carousel, so the plain row stays sharp.
        if (sideBlur) {
            const show = open > 0.01 && sharpWeight > 0.001;
            const left = show ? sharpL / sharpWeight : 0;
            const right = show ? sharpR / sharpWeight : viewW;
            const halfH = cardH0 * 0.56 + SIDE_BLUR_FADE;
            const top = wall.offsetHeight / 2 + liftY * open - halfH;
            const place = (el, x, w, outer) => {
                const on = show && w > 1;
                el.style.visibility = on ? 'visible' : 'hidden';
                if (!on) return;
                el.style.opacity = open.toFixed(3);
                el.style.left = `${x.toFixed(1)}px`;
                el.style.width = `${w.toFixed(1)}px`;
                el.style.top = `${top.toFixed(1)}px`;
                el.style.height = `${(halfH * 2).toFixed(1)}px`;
                // At rest the fade from sharp to blurred sits in the gap
                // between cards, so the neighbour is blurred edge to edge.
                // While "big" passes between two cards the edge of the blur
                // crosses a card, so the fade widens into a soft sweep.
                const swapping = clamp01(2 * (1 - sharpPeak));
                const ramp = Math.max(8, gap) + SIDE_BLUR_SOFTEN * swapping;
                el.style.setProperty('--work-side-ramp', `${Math.min(w, ramp).toFixed(1)}px`);
                el.style.setProperty('--work-side-fade', `${SIDE_BLUR_FADE}px`);
                el.style.setProperty('--work-side-outer', `${outer}px`);
            };
            // Each band runs from the big card out to the last card on that
            // side (plus a short fade), not to the edge of the screen: the
            // blur would otherwise wipe out the page's dot grid wherever there
            // is no card, e.g. left of the first card. No card on a side: no
            // band there at all.
            const sharpLeft = Math.min(viewW, left);
            const sharpRight = Math.max(0, right);
            const hasLeft = rowL < left - 2;
            const hasRight = rowR > right + 2;
            const bandL = Math.max(0, rowL - SIDE_BLUR_EDGE);
            const bandR = Math.min(viewW, rowR + SIDE_BLUR_EDGE);
            place(sideBlur.left, bandL, hasLeft ? sharpLeft - bandL : 0, bandL > 0 ? SIDE_BLUR_EDGE : 0);
            place(sideBlur.right, sharpRight, hasRight ? bandR - sharpRight : 0, bandR < viewW ? SIDE_BLUR_EDGE : 0);
        }

        if (header) {
            const out = clamp01(open * 2.2);
            header.style.opacity = String(1 - out);
            header.style.transform = `translate3d(0, ${(-18 * out).toFixed(2)}px, 0)`;
        }

        setFocus(open > 0.5 ? bigIndex : -1);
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
    // Two more one-way stops sit inside the carousel: after the first card has
    // grown (scrolling down) and after the last card has grown (scrolling up),
    // so the big card settles before the cards start to travel.
    const lenis = window.lenis;
    const GAP_MS = 160;
    const MIN_HOLD_MS = 300;
    const INNER_HOLD_MS = 750;      // inner stops: long enough for the card to finish growing
    const SETTLE_LERP = 0.09;
    let gateY = null;          // doc Y we're settling at, or null
    let heldAt = 0;
    let holdMs = MIN_HOLD_MS;
    let releasedY = null;      // boundary just released, so we don't re-catch it
    let lastInputAt = 0;
    let lastDelta = 0;

    function boundaries() {
        const start = window.scrollY + section.getBoundingClientRect().top - pinTop;
        return [
            { y: start, dir: 0, ms: MIN_HOLD_MS },
            { y: start + introPx + pausePx, dir: 1, ms: INNER_HOLD_MS },             // caught going down only
            { y: start + travel - introPx - pausePx, dir: -1, ms: INNER_HOLD_MS },   // caught going up only
            { y: start + travel, dir: 0, ms: MIN_HOLD_MS },
        ];
    }

    function settle() {
        if (lenis.targetScroll !== gateY) lenis.scrollTo(gateY, { lerp: SETTLE_LERP });
    }

    function hold(y, ms) {
        gateY = y;
        holdMs = ms || MIN_HOLD_MS;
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
        for (const { y: b, dir, ms } of boundaries()) {
            const crosses = (dir >= 0 && from < b - 1 && to > b) || (dir <= 0 && from > b + 1 && to < b);
            if (crosses && (releasedY === null || Math.abs(releasedY - b) > 2)) {
                hold(b, ms);
                return;
            }
        }
        // Re-arm a released boundary once we've moved well away from it.
        if (releasedY !== null && Math.abs(from - releasedY) > 80) releasedY = null;
    }

    // --- Card snap ---------------------------------------------------------
    // While the cards travel, the page never rests between two cards: once a
    // scroll gesture ends, the scroll glides on to the card it was heading
    // for (or back to the one it left, if it barely moved). Scrolling past
    // the first / last card by more than SNAP_COMMIT_PX leaves the carousel
    // as usual.
    const SNAP_IDLE_MS = 110;     // no input for this long = the gesture has ended
    const SNAP_COMMIT_PX = 60;    // scroll at least this far to move on a card
    const SNAP_LERP = 0.07;       // lower = slower, softer glide into place
    let snapTimer = 0;
    let snapFrom = -1;            // card the current gesture started on

    function snapPoints() {
        const first = window.scrollY + section.getBoundingClientRect().top - pinTop + introPx + pausePx;
        return { first, last: first + stepPx * (cards.length - 1) };
    }

    function snapToCard() {
        snapTimer = 0;
        if (gateY !== null || !stepPx || cards.length < 2) return;
        const { first, last } = snapPoints();
        const target = lenis.targetScroll;
        // Heading out of the carousel (or not in it): leave the scroll alone.
        if (target < first - SNAP_COMMIT_PX || target > last + SNAP_COMMIT_PX) { snapFrom = -1; return; }
        const n = cards.length;
        const f = (target - first) / stepPx;
        const from = snapFrom >= 0 ? snapFrom : Math.round(f);
        const commit = SNAP_COMMIT_PX / stepPx;
        let index = from;
        if (f > from + commit) index = Math.max(from + 1, Math.round(f));
        else if (f < from - commit) index = Math.min(from - 1, Math.round(f));
        index = Math.min(n - 1, Math.max(0, index));
        snapFrom = -1;
        const y = first + index * stepPx;
        if (Math.abs(lenis.targetScroll - y) > 0.5) lenis.scrollTo(y, { lerp: SNAP_LERP });
    }

    function trackSnap(now) {
        if (!stepPx) return;
        // First input of a gesture: remember which card it started on.
        if (snapFrom < 0 || now - lastInputAt > GAP_MS) {
            const { first } = snapPoints();
            snapFrom = Math.min(cards.length - 1, Math.max(0, Math.round((lenis.animatedScroll - first) / stepPx)));
        }
        clearTimeout(snapTimer);
        snapTimer = setTimeout(snapToCard, SNAP_IDLE_MS);
    }

    // Runs after Lenis' own wheel handler has moved its target.
    function onInput(e) {
        const now = performance.now();
        const delta = Math.abs((e && e.deltaY) || 0);
        if (gateY !== null && now - heldAt > holdMs) {
            const newGesture = now - lastInputAt > GAP_MS || delta > lastDelta * 1.5 + 4;
            if (newGesture) release();
        }
        trackSnap(now);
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

    // --- "Work" in the navbar ----------------------------------------------
    // The navbar's Work link always lands on the carousel already opened: the
    // row expanded with the first card big, not the plain row of small cards.
    //   - On the home page the click glides there.
    //   - From another page, script.js leaves a note (ARRIVE_KEY) on the click
    //     and the home page opens there directly.
    // On phones the cards are a plain list, so the link behaves as before and
    // goes to the top of the section.
    const ARRIVE_KEY = 'work-nav-open';
    const ARRIVE_GUARD_MS = 2500;   // keep the page there while it finishes loading
    let arriving = false;

    // Scroll position where the first card sits big.
    function openedY() {
        return window.scrollY + section.getBoundingClientRect().top - pinTop + introPx + pausePx;
    }

    function glideOpen() {
        clearTimeout(snapTimer);
        snapFrom = -1;
        releasedY = null;
        if (lenis) {
            // Held like a scroll stop, so the gates on the way are skipped and
            // the next scroll gesture carries on from here.
            hold(openedY(), INNER_HOLD_MS);
        } else {
            window.scrollTo({ top: openedY(), behavior: 'smooth' });
        }
    }

    // Straight there, no animation: used when the page opens on the carousel.
    function jumpOpen() {
        if (listMode || !stepPx) return;
        const y = openedY();
        if (Math.abs(window.scrollY - y) < 1 && expand.target === 1) return;
        gateY = null;
        releasedY = null;
        snapFrom = -1;
        if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
        else window.scrollTo(0, y);
        lastQ = null;               // show it opened at once, without growing
        update();
    }

    document.addEventListener('click', (e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const link = e.target.closest && e.target.closest('a.nav-item');
        if (!link || !link.href || new URL(link.href, location.href).hash !== '#work') return;
        try { sessionStorage.removeItem(ARRIVE_KEY); } catch (_) {}
        if (listMode || !stepPx) return;
        e.preventDefault();
        arriving = false;
        glideOpen();
    }, true);

    try {
        if (sessionStorage.getItem(ARRIVE_KEY) === '1') {
            sessionStorage.removeItem(ARRIVE_KEY);
            arriving = location.hash === '#work' && !(listQuery && listQuery.matches);
        }
    } catch (_) {}
    if (arriving) {
        // Drop the #work from the address so nothing scrolls the page back to
        // the top of the section while it loads.
        try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
        const stop = () => { arriving = false; };
        ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((type) => {
            window.addEventListener(type, stop, { once: true, passive: true });
        });
        // Layout above the carousel can still shift as the page loads; stay on
        // the opened card until it has settled or the visitor does something.
        window.addEventListener('scroll', () => { if (arriving) jumpOpen(); }, { passive: true });
        window.addEventListener('hero-intro:done', () => { if (arriving) jumpOpen(); });
        window.addEventListener('load', () => {
            if (arriving) jumpOpen();
            setTimeout(stop, ARRIVE_GUARD_MS);
        });
    }

    function measureAndArrive() {
        measure();
        if (arriving) jumpOpen();
    }

    window.addEventListener('resize', measure);
    window.addEventListener('load', measureAndArrive);
    if (listQuery && listQuery.addEventListener) listQuery.addEventListener('change', measure);
    measureAndArrive();
})();
