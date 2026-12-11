// "Line boil" on the home page headings: the hand-drawn wobble where the
// letters shift slightly a few times a second. Always on (skipped for visitors
// who ask for reduced motion).
//
// How it works: a handful of SVG filters, each bending the text by a different
// bit of smooth noise. The headline switches from one to the next a few times
// a second, like the frames of a hand-drawn animation. It is on the three hero
// headline lines ("product designer … experiences", not the "Hi, I'm Aditya"
// tag), the two section titles and the footer heading: see SELECTORS.
(function () {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Each entry is one heading; its parts wobble one frame apart.
    const SELECTORS = [
        '.hero-v2__headline-line',
        '#projects .projects-title',
        '#beyond .projects-title',
        '.footer-cta-title',
    ];

    // Tunables.
    const FRAMES = 5;            // different wobble shapes to cycle through
    const FPS = 7;               // switches per second; lower = lazier, higher = jittery
    const STRENGTH = 0.075;      // how far letters shift, as a share of the font size
    const GRAIN = 0.032;         // noise scale: lower = whole words lean, higher = letters crinkle

    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    document.body.appendChild(svg);

    // One set of filters per heading, because the shift is sized to that
    // heading's type size.
    function makeFilters(group) {
        const maps = [];
        for (let i = 0; i < FRAMES; i++) {
            const filter = document.createElementNS(NS, 'filter');
            filter.setAttribute('id', `text-boil-${group}-${i}`);
            // Room around the text so shifted letters are not clipped.
            filter.setAttribute('x', '-5%');
            filter.setAttribute('y', '-20%');
            filter.setAttribute('width', '110%');
            filter.setAttribute('height', '140%');
            filter.setAttribute('color-interpolation-filters', 'sRGB');
            const noise = document.createElementNS(NS, 'feTurbulence');
            noise.setAttribute('type', 'fractalNoise');
            noise.setAttribute('baseFrequency', String(GRAIN));
            noise.setAttribute('numOctaves', '2');
            noise.setAttribute('seed', String(3 + i * 7 + group * 2));
            noise.setAttribute('result', 'noise');
            const map = document.createElementNS(NS, 'feDisplacementMap');
            map.setAttribute('in', 'SourceGraphic');
            map.setAttribute('in2', 'noise');
            map.setAttribute('xChannelSelector', 'R');
            map.setAttribute('yChannelSelector', 'G');
            filter.appendChild(noise);
            filter.appendChild(map);
            svg.appendChild(filter);
            maps.push(map);
        }
        return maps;
    }

    const groups = [];
    SELECTORS.forEach((selector) => {
        const parts = Array.from(document.querySelectorAll(selector));
        if (!parts.length) return;
        // The filter goes on a wrapper inside each element, not the element
        // itself: the home intro animates `filter` on the headline lines, and
        // other scripts measure or move the titles.
        const targets = parts.map((part) => {
            const inner = document.createElement('span');
            inner.className = 'text-boil';
            inner.style.display = 'inline-block';
            while (part.firstChild) inner.appendChild(part.firstChild);
            part.appendChild(inner);
            return inner;
        });
        const index = groups.length;
        groups.push({ index, parts, targets, maps: makeFilters(index), visible: false });
    });
    if (!groups.length) return;

    // Shift scales with the type size, so it reads the same on every heading
    // and every screen.
    function setStrength() {
        groups.forEach((group) => {
            const size = parseFloat(getComputedStyle(group.parts[0]).fontSize) || 48;
            const scale = Math.max(2, size * STRENGTH);
            group.maps.forEach((map) => map.setAttribute('scale', scale.toFixed(2)));
        });
    }
    setStrength();
    window.addEventListener('resize', setStrength, { passive: true });

    let frame = 0;
    let timer = 0;

    function tick() {
        groups.forEach((group) => {
            if (!group.visible) return;
            // Each part is one frame ahead of the one before, so the lines of
            // a heading don't all move as a single block.
            group.targets.forEach((el, i) => {
                el.style.filter = `url(#text-boil-${group.index}-${(frame + i) % FRAMES})`;
            });
        });
        frame = (frame + 1) % FRAMES;
    }

    function sync() {
        const run = !document.hidden && groups.some((group) => group.visible);
        if (run && !timer) {
            tick();
            timer = setInterval(tick, 1000 / FPS);
        } else if (!run && timer) {
            clearInterval(timer);
            timer = 0;
        }
    }

    // Only headings that are on screen are animated, and only while the tab
    // is in front.
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const group = groups.find((g) => g.parts[0] === entry.target);
                if (group) group.visible = entry.isIntersecting;
            });
            sync();
        });
        groups.forEach((group) => observer.observe(group.parts[0]));
    } else {
        groups.forEach((group) => { group.visible = true; });
    }
    document.addEventListener('visibilitychange', sync);
    sync();
})();
