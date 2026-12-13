/* ----------------------------------------------------------------------------
 * work-prototypes.js — small coded "screen recordings" on the work cards.
 *
 * Each work card shows a still image of a phone screen. When a card has been
 * held in the centre of the carousel for a moment (asset/work-carousel.js sends
 * `work-card:dwell`), a coded copy of that screen fades in exactly over the
 * image (same place, same size, same proportions) and plays a short animation.
 * While the visitor stays on the card the animation loops; as soon as the card
 * leaves the centre it fades back to the still image.
 *
 * To add a prototype for another card, add an entry to PROTOTYPES below:
 *   size    the screen's design size in px; it is scaled to fit the image
 *   fonts   fonts to wait for before showing it (so nothing pops in)
 *   html    the screen's markup
 *   load    (root) -> optional promise for anything else that must be loaded
 *                     before the screen is shown (card 2 waits for its clip)
 *   setup   (root, { still }) -> called once after the markup is in the page;
 *                              `still` is the address of the card's image
 *   reset   (root)          -> put the screen back to its first frame
 *   play    (root, helpers) -> one run of the animation (async); it is called
 *                              again and again while the card stays in focus
 * helpers.wait(ms) pauses the run, and ends it at once if the card has left.
 * Styles: ".work-proto", ".zapp-*" (card 1), ".vday-*" (card 2) and ".ipl-*"
 * (card 4) in style.css.
 * ------------------------------------------------------------------------- */
(function () {
    const wall = document.getElementById('work-wall');
    if (!wall) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const START_DELAY_MS = 150;     // after the card's dwell, before the screen fades in
    const FADE_MS = 380;            // image <-> coded screen cross-fade (keep equal to the CSS)
    const CANCELLED = Symbol('cancelled');

    /* ======================================================================
       Card 1 — Zapp Account home (Figma: Portfolio-26, node 1556:70151)
       Tap "Add Money" -> the balance rolls up. It starts at ₹243.06 and
       every further tap adds more for as long as the visitor stays on the
       card. Behind the balance two sine waves travel the whole time, the
       darker one to the right and the lighter one to the left.
       ====================================================================== */
    const ZAPP_DIR = 'asset/work-prototypes/zapp/';
    const ZAPP_START = 243.06;      // balance on the still image
    const ZAPP_FIRST_ADD = 400;     // ₹ added by the first tap (-> ₹643.06)
    const ZAPP_NEXT_ADDS = [200, 300]; // ₹ added by each later tap, in turn
    const ZAPP_MAX = 10000;         // past this the balance starts over from ZAPP_START
    // The two sine waves, drawn in a strip 346px wide and 69px tall. Each is
    // one curve as wide as the strip, so on the first frame they sit where
    // the lines are on the still image.
    //   centre: the line the wave swings around, in px from the strip's top
    //   height: how far it swings above and below that line
    //   length: width of one full wave; smaller = tighter curves
    //   seconds: time to travel one full wave; direction: 1 = right, -1 = left
    const ZAPP_WAVES = {
        dark: { centre: 21, height: -18, length: 346, seconds: 9, direction: 1 },
        light: { centre: 34.5, height: 17, length: 346, seconds: 12, direction: -1 },
    };
    const ZAPP_WAVES_WIDTH = 346;
    const ZAPP_ROLL_MS = 1050;      // how long one digit takes to roll
    const ZAPP_ROLL_STAGGER_MS = 70; // delay between one digit and the next

    const zappIcon = (name, cls, w, h) => (
        `<img class="${cls}" src="${ZAPP_DIR}${name}.svg" alt="" width="${w}" height="${h}" draggable="false">`
    );

    const zapp = {
        size: { width: 360, height: 548.6 },
        fonts: ['800 28px Inter', '700 14px Inter', '600 12px Inter', '500 12px Inter'],
        html: `
            <div class="zapp">
                <div class="zapp-head"></div>

                <!-- two sine waves behind the balance, drawn and moved by setup() -->
                <svg class="zapp-waves" width="346" height="69" viewBox="0 0 346 69" fill="none" aria-hidden="true">
                    <g opacity="0.6" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                        <path data-zapp-wave="light" stroke="#C4E7FF"/>
                        <path data-zapp-wave="dark" stroke="#76B4DD"/>
                    </g>
                </svg>

                <!-- status bar -->
                <span class="zapp-time">9:41</span>
                ${zappIcon('status', 'zapp-status', 67.01, 11.5)}

                <!-- header -->
                ${zappIcon('back', 'zapp-back', 17.99, 17.99)}
                ${zappIcon('logo', 'zapp-logo', 123, 28)}
                <div class="zapp-reward">${zappIcon('reward', 'zapp-reward__coin', 15.99, 15.99)}<span>7</span></div>

                <!-- balance -->
                <div class="zapp-amount" data-zapp-amount>
                    <span class="zapp-amount__rupee">₹</span><span class="zapp-amount__int" data-zapp-int></span><span class="zapp-amount__dec" data-zapp-dec></span>
                </div>

                <div class="zapp-add" data-zapp-add>
                    ${zappIcon('plus', 'zapp-add__plus', 12, 12)}<span>Add Money</span>
                    <span class="zapp-touch" data-zapp-touch></span>
                </div>
                <div class="zapp-autoload">${zappIcon('autoload', 'zapp-autoload__icon', 16.42, 14.56)}<span>Setup Auto-Load</span></div>

                <!-- three main actions -->
                <div class="zapp-actions">
                    <div class="zapp-action">
                        <div class="zapp-tile zapp-tile--scan">${zappIcon('scan-tile', 'zapp-tile__scan', 106, 106)}</div>
                        <span class="zapp-badge">PIN-Less</span>
                        <span class="zapp-action__label">Scan<br>and Pay</span>
                    </div>
                    <div class="zapp-action">
                        <div class="zapp-tile zapp-tile--box">${zappIcon('send-arrow', 'zapp-tile__send', 15, 21)}</div>
                        <span class="zapp-action__label">Send Money<br>to Anyone</span>
                    </div>
                    <div class="zapp-action">
                        <div class="zapp-tile zapp-tile--box">${zappIcon('transfer', 'zapp-tile__transfer', 24, 24)}</div>
                        <span class="zapp-badge">₹0 fee</span>
                        <span class="zapp-action__label">Transfer to<br>Account</span>
                    </div>
                </div>

                <!-- tip -->
                ${zappIcon('tooltip-tip', 'zapp-tip__arrow', 19.05, 15.5)}
                <div class="zapp-tip">
                    ${zappIcon('sparkle', 'zapp-tip__icon', 24, 24)}
                    <span class="zapp-tip__text"><b>Experience faster and secure payments</b> without a PIN</span>
                </div>

                <!-- quick actions -->
                <div class="zapp-quick">
                    <div class="zapp-quick__item">
                        <div class="zapp-quick__tile">${zappIcon('history', 'zapp-quick__history', 19.19, 19.49)}</div>
                        <span>Payment<br>History</span>
                    </div>
                    <div class="zapp-quick__item">
                        <div class="zapp-quick__tile">
                            ${zappIcon('tap-3', 'zapp-quick__tap zapp-quick__tap--3', 8.996, 4.001)}
                            ${zappIcon('tap-2', 'zapp-quick__tap zapp-quick__tap--2', 12.99, 4.998)}
                            ${zappIcon('tap-1', 'zapp-quick__tap zapp-quick__tap--1', 18.99, 5.997)}
                        </div>
                        <span>Tap and<br>Pay</span>
                    </div>
                    <div class="zapp-quick__item">
                        <div class="zapp-quick__tile">${zappIcon('view-card', 'zapp-quick__card', 19.91, 15.99)}</div>
                        <span>View Card</span>
                    </div>
                    <div class="zapp-quick__item">
                        <div class="zapp-quick__tile">${zappIcon('manage', 'zapp-quick__manage', 18.69, 20.05)}</div>
                        <span>Manage<br>Account</span>
                    </div>
                </div>
            </div>`,

        setup(root) {
            const measure = document.createElement('canvas').getContext('2d');
            // Draw each wave one wavelength wider than the strip on both sides
            // and slide it sideways by exactly one wavelength, over and over:
            // it never visibly jumps.
            const waves = Object.keys(ZAPP_WAVES).map((name) => {
                const { centre, height, length, seconds, direction } = ZAPP_WAVES[name];
                const path = root.querySelector(`[data-zapp-wave="${name}"]`);
                let d = '';
                for (let x = -length; x <= ZAPP_WAVES_WIDTH + length; x += 3) {
                    const y = centre + height * Math.cos((2 * Math.PI * x) / length);
                    d += `${d ? 'L' : 'M'}${x} ${y.toFixed(2)}`;
                }
                path.setAttribute('d', d);
                const anim = path.animate(
                    [{ transform: 'translateX(0px)' }, { transform: `translateX(${direction * length}px)` }],
                    { duration: seconds * 1000, iterations: Infinity, easing: 'linear' }
                );
                anim.pause();
                return anim;
            });
            root.__zapp = {
                waves,
                paise: Math.round(ZAPP_START * 100),   // balance, in paise
                taps: 0,
                anims: [],
                intHost: root.querySelector('[data-zapp-int]'),
                decHost: root.querySelector('[data-zapp-dec]'),
                widthOf(char, font) { measure.font = font; return measure.measureText(char).width; },
            };
        },

        // "64306" paise -> ["643", ".06"]; thousands get a comma ("1,143").
        format(paise) {
            const [int, dec] = (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split('.');
            return [int, `.${dec}`];
        },

        // Draw the balance going from one value to another. Each character of
        // the new value gets a column: a digit's column holds the digits it
        // passes through, newest on top, and slides down through them. A digit
        // that does not change still goes once round, so every column rolls.
        // Characters the old value did not have (a new leading digit, a
        // comma) grow in from nothing. Returns what to animate.
        draw(root, fromPaise, toPaise) {
            const state = root.__zapp;
            const from = zapp.format(fromPaise);
            const to = zapp.format(toPaise);
            const columns = [];
            [[state.intHost, '800 28px Inter'], [state.decHost, '800 20px Inter']].forEach(([host, font], part) => {
                host.textContent = '';
                const oldText = from[part];
                const newText = to[part];
                newText.split('').forEach((char, i) => {
                    // match characters from the right, so units stay under units
                    const old = oldText[oldText.length - (newText.length - i)] || '';
                    const col = document.createElement('span');
                    col.className = 'zapp-digit';
                    const strip = document.createElement('span');
                    strip.className = 'zapp-digit__strip';
                    let cells = [char];
                    if (/\d/.test(char)) {
                        if (/\d/.test(old)) {
                            const a = Number(old);
                            const steps = ((Number(char) - a + 10) % 10) || 10;
                            cells = [];
                            for (let k = steps; k >= 0; k--) cells.push(String((a + k) % 10));
                        } else {
                            cells = [char, ''];     // a new digit drops in from above
                        }
                    }
                    cells.forEach((text) => {
                        const cell = document.createElement('span');
                        cell.className = 'zapp-digit__cell';
                        cell.textContent = text;
                        strip.appendChild(cell);
                    });
                    col.appendChild(strip);
                    host.appendChild(col);
                    const steps = cells.length - 1;
                    const startW = old ? state.widthOf(old, font) : 0;
                    const endW = state.widthOf(char, font);
                    // first frame: the old character showing, at its own width
                    col.style.width = `${startW.toFixed(2)}px`;
                    col.style.opacity = old ? '' : '0';
                    strip.style.transform = `translateY(${-steps * 100 / (steps + 1)}%)`;
                    columns.push({ col, strip, steps, startW, endW, isNew: !old, moves: steps > 0 || !old });
                });
            });
            return columns;
        },

        reset(root) {
            const state = root.__zapp;
            if (!state) return;
            state.anims.forEach((a) => a.cancel());
            state.anims = [];
            state.paise = Math.round(ZAPP_START * 100);
            state.taps = 0;
            // waves back to where they are on the still image, and still
            state.waves.forEach((wave) => { wave.pause(); wave.currentTime = 0; });
            zapp.draw(root, state.paise, state.paise);
            root.querySelector('[data-zapp-amount]').style.opacity = '';
        },

        async play(root, { wait, track }) {
            const state = root.__zapp;
            const add = root.querySelector('[data-zapp-add]');
            const touch = root.querySelector('[data-zapp-touch]');
            const amount = root.querySelector('[data-zapp-amount]');
            state.waves.forEach((wave) => wave.play());

            // How much this tap adds. Once the balance would pass the limit it
            // starts over: the balance dips out, resets, and comes back.
            let rupees = state.taps === 0 ? ZAPP_FIRST_ADD : ZAPP_NEXT_ADDS[(state.taps - 1) % ZAPP_NEXT_ADDS.length];
            if (state.paise + rupees * 100 > ZAPP_MAX * 100) {
                track(amount.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards', easing: 'ease-in' }));
                await wait(260);
                zapp.reset(root);
                track(amount.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' }));
                rupees = ZAPP_FIRST_ADD;
            }

            await wait(state.taps === 0 ? 750 : 250);

            // 1. A finger comes down on "Add Money": the touch mark appears and
            //    the button dips, then springs back.
            track(touch.animate(
                [{ opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1, offset: 0.4 }, { opacity: 1, scale: 0.9, offset: 0.62 }, { opacity: 0, scale: 1.7 }],
                { duration: 620, easing: 'ease-out' }
            ));
            await wait(170);
            track(add.animate(
                [{ scale: 1 }, { scale: 0.93, offset: 0.32 }, { scale: 1.035, offset: 0.68 }, { scale: 1 }],
                { duration: 460, easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)' }
            ));
            await wait(330);

            // 2. The balance counts up to the new amount: every digit rolls
            //    down into place, one after the other from the left.
            const next = state.paise + rupees * 100;
            state.anims.forEach((a) => a.cancel());
            const columns = zapp.draw(root, state.paise, next);
            state.paise = next;
            state.taps += 1;
            state.anims = [];
            columns.forEach(({ col, strip, steps, startW, endW, isNew, moves }, i) => {
                if (!moves) return;
                const timing = {
                    duration: ZAPP_ROLL_MS,
                    delay: i * ZAPP_ROLL_STAGGER_MS,
                    easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)',
                    fill: 'both',
                };
                state.anims.push(strip.animate(
                    [{ transform: `translateY(${-steps * 100 / (steps + 1)}%)` }, { transform: 'translateY(0%)' }],
                    timing
                ));
                const widen = [{ width: `${startW.toFixed(2)}px` }, { width: `${endW.toFixed(2)}px` }];
                if (isNew) { widen[0].opacity = 0; widen[1].opacity = 1; }
                state.anims.push(col.animate(widen, timing));
            });
            // Hold on the new balance before the next tap. (These animations
            // are kept, not cleared with the run, so the balance stays put.)
            await wait(ZAPP_ROLL_MS + columns.length * ZAPP_ROLL_STAGGER_MS + 1500);
        },
    };

    /* ======================================================================
       Card 2 — PayZapp Valentine's letter: "Tap to open"
       A finger taps the envelope, the seal pops off, and the letter flies up
       out of the envelope and away. Then the "Tap to open" page fades back in
       and it starts again, so it loops from the same frame every time.

       Unlike card 1 this one is not rebuilt in code: the opening is a short
       recorded clip (no sound) whose first frame is the card's still image
       and whose last frame is the empty sky. Only the finger mark is drawn
       here.
       ====================================================================== */
    const VDAY_CLIP = 'asset/work-prototypes/valentine/open.mp4?v=2';
    const VDAY_FIRST_WAIT_MS = 800;  // on the envelope before the first tap
    const VDAY_NEXT_WAIT_MS = 900;   // on the envelope before every later tap
    const VDAY_SKY_MS = 150;         // on the empty sky after the letter has gone
    const VDAY_BACK_MS = 700;        // the "Tap to open" page fading back in

    const valentine = {
        size: { width: 360, height: 650 },
        html: `
            <div class="vday">
                <video class="vday-clip" data-vday-clip src="${VDAY_CLIP}" muted playsinline preload="auto"
                    disablepictureinpicture disableremoteplayback tabindex="-1"></video>
                <span class="vday-touch" data-vday-touch></span>
            </div>`,

        // Ready once the clip can show its first frame. (Phones often do not
        // load a clip before it is played, so do not wait for ever; until the
        // clip paints, the still image set in setup() shows in its place.)
        load(root) {
            const clip = root.querySelector('[data-vday-clip]');
            clip.muted = true;
            return new Promise((resolve, reject) => {
                if (clip.readyState >= 2) { resolve(); return; }
                clip.addEventListener('loadeddata', resolve, { once: true });
                clip.addEventListener('error', () => reject(new Error('valentine clip failed to load')), { once: true });
                setTimeout(resolve, 2500);
                clip.load();
            });
        },

        setup(root, { still }) {
            // The still image sits behind the clip, so fading the clip out
            // lands exactly on the envelope.
            if (still) root.querySelector('.vday').style.backgroundImage = `url("${still}")`;
            root.__vday = { clip: root.querySelector('[data-vday-clip]'), taps: 0 };
        },

        reset(root) {
            const state = root.__vday;
            if (!state) return;
            state.taps = 0;
            state.clip.pause();
            if (state.clip.currentTime !== 0) state.clip.currentTime = 0;
        },

        async play(root, { wait, track }) {
            const { clip } = root.__vday;
            const touch = root.querySelector('[data-vday-touch]');
            await wait(root.__vday.taps === 0 ? VDAY_FIRST_WAIT_MS : VDAY_NEXT_WAIT_MS);
            root.__vday.taps += 1;

            // 1. A finger comes down on the seal. (The envelope's own dip is
            //    the first frames of the clip.)
            track(touch.animate(
                [{ opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1, offset: 0.4 }, { opacity: 1, scale: 0.9, offset: 0.62 }, { opacity: 0, scale: 1.7 }],
                { duration: 620, easing: 'ease-out' }
            ));
            await wait(190);

            // 2. The envelope opens and the letter flies away.
            try {
                await clip.play();
            } catch (_) {
                // The browser would not play it (for example a phone in
                // low-power mode): stay on the envelope and try again later.
                await wait(4000);
                return;
            }
            while (!clip.ended) await wait(80);
            await wait(VDAY_SKY_MS);

            // 3. Back to the start: the clip fades away over the still image
            //    behind it, so the envelope and "Tap to open" fade back in on
            //    the same sky. The clip then rewinds out of sight.
            track(clip.animate([{ opacity: 1 }, { opacity: 0 }], { duration: VDAY_BACK_MS, easing: 'ease-in-out', fill: 'forwards' }));
            await wait(VDAY_BACK_MS + 30);
            clip.pause();
            clip.currentTime = 0;
            for (let i = 0; i < 25 && clip.seeking; i++) await wait(40);
        },
    };

    /* ======================================================================
       Card 4 — PayZapp IPL: "6 Runs Scored" after a payment
       On the payment success screen the cricket sheet rises from the bottom,
       the fan lifts the "CHHAKKA" board and cheers, and the sheet leaves
       again. It keeps doing that for as long as the visitor stays on the card.

       Like card 2 this is a recorded clip of the prototype (no sound). It
       starts and ends on the same frame, the success screen without the
       sheet, so it runs round and round with no jump. The card's still
       image is the same screen with the sheet up.
       ====================================================================== */
    const IPL_CLIP = 'asset/work-prototypes/ipl/runs.mp4?v=2';

    const ipl = {
        size: { width: 360, height: 800 },
        html: `
            <div class="ipl">
                <video class="ipl-clip" data-ipl-clip src="${IPL_CLIP}" muted playsinline preload="auto"
                    disablepictureinpicture disableremoteplayback tabindex="-1"></video>
            </div>`,

        // Ready once the clip can show its first frame (see card 2).
        load(root) {
            const clip = root.querySelector('[data-ipl-clip]');
            clip.muted = true;
            return new Promise((resolve, reject) => {
                if (clip.readyState >= 2) { resolve(); return; }
                clip.addEventListener('loadeddata', resolve, { once: true });
                clip.addEventListener('error', () => reject(new Error('ipl clip failed to load')), { once: true });
                setTimeout(resolve, 2500);
                clip.load();
            });
        },

        setup(root, { still }) {
            // The still image sits behind the clip until the clip has painted.
            if (still) root.querySelector('.ipl').style.backgroundImage = `url("${still}")`;
            root.__ipl = { clip: root.querySelector('[data-ipl-clip]') };
        },

        reset(root) {
            const state = root.__ipl;
            if (!state) return;
            state.clip.pause();
            if (state.clip.currentTime !== 0) state.clip.currentTime = 0;
        },

        // One run = the clip once through, then back to its first frame.
        async play(root, { wait }) {
            const { clip } = root.__ipl;
            try {
                await clip.play();
            } catch (_) {
                // The browser would not play it (for example a phone in
                // low-power mode): stay as it is and try again later.
                await wait(4000);
                return;
            }
            while (!clip.ended) await wait(80);
            clip.currentTime = 0;
            for (let i = 0; i < 25 && clip.seeking; i++) await wait(40);
        },
    };

    const PROTOTYPES = { 'card-1': zapp, 'card-2': valentine, 'card-4': ipl };

    /* ======================================================================
       The player: shared by every prototype
       ====================================================================== */
    const players = new Map();      // card -> player

    function keyOf(card) {
        return Object.keys(PROTOTYPES).find((key) => card.classList.contains(key)) || '';
    }

    function createPlayer(card, def) {
        const frame = document.createElement('div');
        frame.className = 'work-proto';
        frame.setAttribute('aria-hidden', 'true');
        frame.style.setProperty('--proto-w', `${def.size.width}px`);
        frame.style.setProperty('--proto-h', `${def.size.height}px`);
        frame.style.aspectRatio = `${def.size.width} / ${def.size.height}`;
        const screen = document.createElement('div');
        screen.className = 'work-proto__screen';
        screen.innerHTML = def.html;
        frame.appendChild(screen);
        card.appendChild(frame);

        // Cut the screen to the still image's own outline, so the corners are
        // exactly the same shape and nothing changes at the edges in the fade.
        const still = card.querySelector('.home-card-overlay-image');
        const stillSrc = still && (still.currentSrc || still.src);
        if (stillSrc) {
            const mask = `url("${stillSrc}")`;
            frame.style.webkitMaskImage = mask;
            frame.style.maskImage = mask;
        }

        // The screen is laid out at its design size and scaled to the frame,
        // which sits exactly where the still image is.
        const fit = () => {
            const w = frame.offsetWidth;
            if (w) frame.style.setProperty('--proto-scale', (w / def.size.width).toFixed(5));
        };
        fit();
        if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(frame);

        const player = { card, def, frame, root: screen, run: null, ready: null };

        // Everything the screen needs, loaded before it is ever shown.
        const images = Array.from(screen.querySelectorAll('img')).map((img) => (
            img.decode ? img.decode().catch(() => {}) : Promise.resolve()
        ));
        const fonts = (def.fonts || []).map((font) => (
            document.fonts && document.fonts.load ? document.fonts.load(font).catch(() => {}) : Promise.resolve()
        ));
        const extra = def.load ? [def.load(screen)] : [];
        player.ready = Promise.all(images.concat(fonts, extra)).then(() => {
            if (def.setup) def.setup(screen, { still: stillSrc || '' });
            if (def.reset) def.reset(screen);
        });
        player.ready.catch(() => {});   // reported where it is awaited, in start()
        return player;
    }

    function playerFor(card) {
        const def = PROTOTYPES[keyOf(card)];
        if (!def) return null;
        let player = players.get(card);
        if (!player) {
            player = createPlayer(card, def);
            players.set(card, player);
        }
        return player;
    }

    function stop(card) {
        const player = players.get(card);
        if (!player || !player.run) return;
        const run = player.run;
        player.run = null;
        run.cancelled = true;
        run.cancel();
        player.frame.classList.remove('is-on');
        // Once the still image is back, put the screen on its first frame.
        setTimeout(() => {
            if (player.run) return;
            run.anims.forEach((a) => a.cancel());
            if (player.def.reset) player.def.reset(player.root);
        }, FADE_MS + 40);
    }

    async function start(card) {
        const player = playerFor(card);
        if (!player) return;
        const def = player.def;
        if (player.run) return;

        const run = { cancelled: false, anims: [], cancel() {} };
        player.run = run;
        const helpers = {
            // Pause; ends the run at once if the card has left the centre.
            wait: (ms) => new Promise((resolve, reject) => {
                if (run.cancelled) { reject(CANCELLED); return; }
                const timer = setTimeout(resolve, ms);
                run.cancel = () => { clearTimeout(timer); reject(CANCELLED); };
            }),
            // Register an animation so it is cleared when the run ends.
            track: (anim) => { run.anims.push(anim); return anim; },
        };

        try {
            await player.ready;
            await helpers.wait(START_DELAY_MS);
            run.anims.forEach((a) => a.cancel());
            if (def.reset) def.reset(player.root);
            player.frame.classList.add('is-on');
            await helpers.wait(FADE_MS);
            // Loop for as long as the visitor stays on the card.
            while (!run.cancelled) {
                await def.play(player.root, helpers);
                run.anims.forEach((a) => a.cancel());
                run.anims = [];
            }
        } catch (err) {
            if (err !== CANCELLED) console.warn('[work-prototypes]', err);
        }
    }

    const cards = Array.from(wall.querySelectorAll('.work-card')).filter((card) => keyOf(card));
    if (!cards.length) return;

    // Once the visitor has settled on any card, get the other cards' screens
    // loaded too, so theirs are ready by the time they are reached.
    let warmed = false;
    function warmUp() {
        if (warmed) return;
        warmed = true;
        setTimeout(() => cards.forEach(playerFor), 1200);
    }

    wall.addEventListener('work-card:dwell', (event) => {
        const card = event.detail && event.detail.card;
        if (card && keyOf(card)) start(card);
        warmUp();
    });

    // The carousel drops `is-dwelling` the moment a card leaves the centre.
    if (typeof MutationObserver !== 'undefined') {
        const watcher = new MutationObserver((records) => {
            records.forEach(({ target }) => {
                if (!target.classList.contains('is-dwelling')) stop(target);
            });
        });
        cards.forEach((card) => watcher.observe(card, { attributes: true, attributeFilter: ['class'] }));
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) cards.forEach(stop);
        else cards.forEach((card) => { if (card.classList.contains('is-dwelling')) start(card); });
    });
})();
