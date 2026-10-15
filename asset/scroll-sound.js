// Shared UI sounds, synthesized with Web Audio (no audio files). Used by the
// home intro, the work carousel and the beyond-the-pixels gallery.
//
//   window.PortfolioSound.thud({ volume, pitch, force })  low, contained thud
//   window.PortfolioSound.tick({ volume, pitch })         small dry tick
//   window.PortfolioSound.whoosh({ volume, duration })    soft filtered-noise swell
//   window.PortfolioSound.blip({ volume, pitch })         tiny soft sine blip
//   window.PortfolioSound.chime({ volume, step })         small bell; step picks a
//                                                         note on a pentatonic scale
//   window.PortfolioSound.pen({ volume, duration, strokes, gap }) pen on paper: a
//                                                         band-passed noise swoosh; several
//                                                         short strokes read as writing
//   window.PortfolioSound.marimba({ volume, step, chord }) soft wooden mallet note on a
//                                                         lower pentatonic; chord adds
//                                                         the note two steps up
//
//   volume: 0–1 multiplier on the base level (default 1)
//   pitch:  multiplier on frequency (default 1; <1 = deeper)
//
// Browsers only let a page make sound after the visitor interacts with it
// (click, key, tap). The context is created up front (it starts suspended) and
// resumed on the first gesture. Sounds requested while it is suspended are
// skipped, never queued, so nothing bursts out on resume. Loaded without
// `defer`, before asset/hero-intro.js, so the intro can use it.
(function () {
    const BASE_VOLUME = 0.15;
    const THUD_MIN_GAP_S = 0.06;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    let ctx = null;
    let lastThudAt = 0;

    try { if (Ctx) ctx = new Ctx(); } catch (_) { ctx = null; }

    function unlock() {
        if (!ctx && Ctx) ctx = new Ctx();
        if (ctx && ctx.state === 'suspended') ctx.resume();
    }
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((type) => {
        window.addEventListener(type, unlock, { passive: true });
    });

    // Only play when the browser actually lets us.
    const ready = () => ctx && ctx.state === 'running';

    function output(volume) {
        const out = ctx.createGain();
        out.gain.value = BASE_VOLUME * volume;
        out.connect(ctx.destination);
        return out;
    }

    function noiseBuffer(seconds, decayPower) {
        const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
            const env = decayPower ? Math.pow(1 - i / len, decayPower) : 1;
            data[i] = (Math.random() * 2 - 1) * env;
        }
        return buffer;
    }

    function thud({ volume = 1, pitch = 1, force = false } = {}) {
        if (!ready()) return;
        const now = ctx.currentTime;
        if (!force && now - lastThudAt < THUD_MIN_GAP_S) return;
        lastThudAt = now;
        const out = output(volume);

        // Body: a short sine drop...
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime((150 + Math.random() * 12) * pitch, now);
        osc.frequency.exponentialRampToValueAtTime(62 * pitch, now + 0.06);
        const body = ctx.createGain();
        body.gain.setValueAtTime(0.0001, now);
        body.gain.exponentialRampToValueAtTime(0.5, now + 0.004);
        body.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

        // ...and a soft, heavily low-passed tap for the contact, no sparkle.
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer(0.012, 3);
        const low = ctx.createBiquadFilter();
        low.type = 'lowpass';
        low.frequency.value = 700 * pitch;
        low.Q.value = 0.7;
        const tap = ctx.createGain();
        tap.gain.value = 0.18;

        osc.connect(body).connect(out);
        noise.connect(low).connect(tap).connect(out);
        osc.start(now);
        osc.stop(now + 0.09);
        noise.start(now);
    }

    function tick({ volume = 1, pitch = 1 } = {}) {
        if (!ready()) return;
        const now = ctx.currentTime;
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer(0.008, 4);
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 1400 * pitch;
        band.Q.value = 2;
        noise.connect(band).connect(output(volume * 0.9));
        noise.start(now);
    }

    function whoosh({ volume = 1, duration = 1.1 } = {}) {
        if (!ready()) return;
        const now = ctx.currentTime;
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer(duration, 0);
        const low = ctx.createBiquadFilter();
        low.type = 'lowpass';
        low.Q.value = 0.6;
        low.frequency.setValueAtTime(180, now);
        low.frequency.exponentialRampToValueAtTime(1100, now + duration * 0.6);
        low.frequency.exponentialRampToValueAtTime(260, now + duration);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.5, now + duration * 0.45);
        env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        noise.connect(low).connect(env).connect(output(volume));
        noise.start(now);
        noise.stop(now + duration + 0.02);
    }

    function blip({ volume = 1, pitch = 1 } = {}) {
        if (!ready()) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880 * pitch, now);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.25, now + 0.004);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
        osc.connect(env).connect(output(volume));
        osc.start(now);
        osc.stop(now + 0.06);
    }

    // Major pentatonic from C6, so any mix of steps sounds consonant.
    const PENTATONIC = [1046.5, 1174.7, 1318.5, 1568.0, 1760.0, 2093.0, 2349.3, 2637.0];

    function chime({ volume = 1, step = 0 } = {}) {
        if (!ready()) return;
        const now = ctx.currentTime;
        const f = PENTATONIC[((step % PENTATONIC.length) + PENTATONIC.length) % PENTATONIC.length];
        const out = output(volume);
        // Bell-like partials (slightly inharmonic) with their own decays: the
        // higher ones die first, leaving a soft ring.
        [[1, 0.5, 0.9], [2.01, 0.22, 0.5], [2.76, 0.14, 0.35], [5.4, 0.06, 0.18]].forEach(([ratio, gain, decay]) => {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f * ratio, now);
            const env = ctx.createGain();
            env.gain.setValueAtTime(0.0001, now);
            env.gain.exponentialRampToValueAtTime(gain, now + 0.003);
            env.gain.exponentialRampToValueAtTime(0.0001, now + decay);
            osc.connect(env).connect(out);
            osc.start(now);
            osc.stop(now + decay + 0.02);
        });
    }

    // Major pentatonic from C5, two octaves: warm and mellow for the mallet.
    const MARIMBA_SCALE = [523.3, 587.3, 659.3, 784.0, 880.0, 1046.5, 1174.7, 1318.5, 1568.0, 1760.0];

    function malletNote(f, volume, at) {
        const out = output(volume);
        // Marimba-ish: a round fundamental plus a quickly fading 4th partial
        // for the "wood" of the strike; a low-pass keeps it soft.
        const low = ctx.createBiquadFilter();
        low.type = 'lowpass';
        low.frequency.value = 2400;
        low.connect(out);
        [[1, 0.55, 0.42], [3.98, 0.12, 0.07]].forEach(([ratio, gain, decay]) => {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f * ratio, at);
            const env = ctx.createGain();
            env.gain.setValueAtTime(0.0001, at);
            env.gain.exponentialRampToValueAtTime(gain, at + 0.006);
            env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
            osc.connect(env).connect(low);
            osc.start(at);
            osc.stop(at + decay + 0.02);
        });
    }

    function marimba({ volume = 1, step = 0, chord = false } = {}) {
        if (!ready()) return;
        const now = ctx.currentTime;
        const n = MARIMBA_SCALE.length;
        const i = ((step % n) + n) % n;
        malletNote(MARIMBA_SCALE[i], volume, now);
        // Chord: a second, softer note two steps up, struck a hair later.
        if (chord) malletNote(MARIMBA_SCALE[Math.min(n - 1, i + 2)], volume * 0.7, now + 0.035);
    }

    // Pen on paper, kept low and soothing: noise through a low band-pass that
    // drifts gently upward as the pen moves, softened by a low-pass, with an
    // eased attack and a long soft tail. One long stroke reads as a soft
    // strike-through swoosh; a few short ones read as handwriting.
    function pen({ volume = 1, duration = 0.45, strokes = 1, gap = 0.07 } = {}) {
        if (!ready()) return;
        const start = ctx.currentTime;
        for (let k = 0; k < strokes; k++) {
            const at = start + k * (duration + gap);
            const noise = ctx.createBufferSource();
            noise.buffer = noiseBuffer(duration, 0);
            const band = ctx.createBiquadFilter();
            band.type = 'bandpass';
            band.Q.value = 0.6;
            const f0 = 650 + Math.random() * 120;
            band.frequency.setValueAtTime(f0, at);
            band.frequency.exponentialRampToValueAtTime(f0 * 1.45, at + duration);
            const low = ctx.createBiquadFilter();
            low.type = 'lowpass';
            low.frequency.value = 1400;
            low.Q.value = 0.5;
            const env = ctx.createGain();
            env.gain.setValueAtTime(0.0001, at);
            env.gain.exponentialRampToValueAtTime(0.32, at + Math.min(0.08, duration * 0.35));
            env.gain.exponentialRampToValueAtTime(0.14, at + duration * 0.7);
            env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
            noise.connect(band).connect(low).connect(env).connect(output(volume));
            noise.start(at);
            noise.stop(at + duration + 0.02);
        }
    }

    window.PortfolioSound = { thud, tick, whoosh, blip, chime, marimba, pen };
})();
