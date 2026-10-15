// Soft, inertial page scroll: content eases toward the target position, so it
// starts with a slight lag and glides to a stop. Native scroll stays underneath,
// so sticky sections and scroll listeners keep working.
(function () {
    if (typeof Lenis === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const lenis = new Lenis({
        lerp: 0.07,          // lower = lazier follow
        wheelMultiplier: 0.9,
        smoothWheel: true,
        syncTouch: false     // keep native touch feel on phones
    });
    window.lenis = lenis;

    // Hold the page still while the home intro plays.
    if (document.documentElement.classList.contains('hero-intro')) {
        lenis.stop();
        window.addEventListener('hero-intro:done', () => lenis.start(), { once: true });
    }

    function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    // In-page anchor links (e.g. navbar "Work") glide too.
    document.addEventListener('click', (e) => {
        const a = e.target.closest && e.target.closest('a[href^="#"]');
        if (!a || a.getAttribute('href').length < 2) return;
        const target = document.querySelector(a.getAttribute('href'));
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { duration: 1.4 });
    });
})();
