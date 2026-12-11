#!/usr/bin/env node
/**
 * Builds the folder Cloudflare serves: ./dist
 *
 * The source files in this repo stay exactly as they are. This script makes
 * a copy for Cloudflare and, in that copy only:
 *
 *   1. Points every image, font, sound and video at this same site instead
 *      of jsDelivr / GitHub Pages, so a visitor's browser talks to one
 *      server only.
 *   2. Puts those files under a versioned address (/_a/<version>/asset/...)
 *      so browsers can keep them forever; the version changes automatically
 *      whenever any file in asset/ changes.
 *   3. Makes a smaller WebP copy of each PNG/JPG and uses it where a page
 *      refers to the image by its full path. The original stays available.
 *   4. Downloads the web fonts and script libraries the pages load from
 *      other companies (Google Fonts, jsDelivr, cdnjs) and serves them
 *      from this site too. If a download fails, that page simply keeps
 *      the original address.
 *   5. Writes the caching and security header rules (_headers), the list
 *      of addresses that run server code (_routes.json), a "page not found"
 *      page, and copies the server code to _worker.js.
 *
 * Run:  node scripts/build-cloudflare.mjs
 */
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

// Folders copied as they are.
const COPY_DIRS = ['asset', 'content'];
// Root-level files that are part of the site (by extension).
const ROOT_EXTENSIONS = new Set(['.html', '.css', '.js', '.webmanifest', '.txt', '.xml', '.ico']);
// Root-level files that are tooling, not site content.
const ROOT_SKIP = new Set(['opencode.json']);

const TEXT_EXTENSIONS = new Set(['.html', '.css', '.js', '.mjs', '.json', '.webmanifest', '.svg']);
const MEDIA_EXTENSIONS = new Set(['mp4', 'm4v', 'mov', 'webm', 'mp3', 'm4a', 'wav', 'ogg']);
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg']);

// Images that other software reads by exact type (browser tab icon, home
// screen icon). These are never swapped for WebP.
const KEEP_ORIGINAL_FORMAT = [/^asset\/favicon/i, /^asset\/pwa\//i];

const WEBP_MIN_BYTES = 12 * 1024;      // not worth converting below this
const WEBP_MIN_SAVING = 0.15;          // keep WebP only if at least 15% smaller
const MAX_TEXT_BYTES = 3 * 1024 * 1024;

const CDN_PREFIXES = [
    /https:\/\/cdn\.jsdelivr\.net\/gh\/Aaditxn13\/Portfolio---2026@[0-9a-f]{7,40}\//gi,
    /https:\/\/aaditxn13\.github\.io\/Portfolio---2026\//gi
];

// Files the pages load from other companies' servers.
const EXTERNAL_SCRIPT = /https:\/\/(?:cdn\.jsdelivr\.net\/npm|cdnjs\.cloudflare\.com\/ajax\/libs|unpkg\.com)\/[^"'`\s<>()]+?\.js(?![A-Za-z0-9_.-])/g;
const EXTERNAL_FONT_CSS = /https:\/\/fonts\.googleapis\.com\/css2?\?[^"'`\s<>]+/g;
const FONT_FILE = /https:\/\/fonts\.gstatic\.com\/[^"'`\s<>()]+/g;
const FONT_HINT = /[ \t]*<link\b[^>]*\brel=["'](?:preconnect|dns-prefetch)["'][^>]*\bhref=["']https:\/\/fonts\.(?:googleapis|gstatic)\.com[^"']*["'][^>]*>[ \t]*\r?\n?/gi;
// Google Fonts sends the compact modern font format only to browsers it
// recognises, so the build introduces itself as one.
const BROWSER_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
// Downloads are kept here so later builds do not need the network.
const DOWNLOAD_CACHE = path.join(ROOT, 'node_modules', '.cache', 'cloudflare-build');

const NOT_FOUND_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Page not found</title>
<style>
    html { color-scheme: light dark; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 16px/1.5 system-ui, -apple-system, sans-serif; background: #f7f6f3; color: #1a1a1a; }
    main { padding: 24px; text-align: center; }
    h1 { margin: 0 0 8px; font-size: 22px; font-weight: 600; }
    p { margin: 0 0 20px; opacity: .7; }
    a { color: inherit; }
    @media (prefers-color-scheme: dark) { body { background: #141414; color: #f2f2f2; } }
</style>
</head>
<body>
<main>
    <h1>Page not found</h1>
    <p>This address does not exist on this site.</p>
    <a href="/">Back to the home page</a>
</main>
</body>
</html>
`;

async function walk(dir) {
    const out = [];
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        if (entry.name === '.DS_Store') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...await walk(full));
        else if (entry.isFile()) out.push(full);
    }
    return out;
}

const toPosix = (p) => p.split(path.sep).join('/');
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KB`;
const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

async function copyInto(srcAbs, destAbs) {
    await fs.mkdir(path.dirname(destAbs), { recursive: true });
    await fs.copyFile(srcAbs, destAbs);
}

const sha = (value, length) => createHash('sha256').update(value).digest('hex').slice(0, length);

async function download(url) {
    const cached = path.join(DOWNLOAD_CACHE, sha(url, 32));
    try { return await fs.readFile(cached); } catch { /* not downloaded yet */ }
    const response = await fetch(url, {
        headers: { 'user-agent': BROWSER_UA },
        signal: AbortSignal.timeout(30_000)
    });
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    const body = Buffer.from(await response.arrayBuffer());
    if (!body.byteLength) throw new Error(`empty answer for ${url}`);
    await fs.mkdir(DOWNLOAD_CACHE, { recursive: true });
    await fs.writeFile(cached, body);
    return body;
}

/**
 * Finds every outside font stylesheet and script library mentioned in the
 * given text files, saves a copy under dist/_a/ and returns
 * Map(original address as written -> address on this site).
 */
async function localiseExternal(textFiles) {
    const found = new Set();
    for (const file of textFiles) {
        const text = await fs.readFile(file, 'utf8');
        for (const pattern of [EXTERNAL_SCRIPT, EXTERNAL_FONT_CSS]) {
            for (const match of text.matchAll(pattern)) found.add(match[0]);
        }
    }
    const replacements = new Map();
    const failures = [];
    let bytes = 0;
    for (const written of [...found].sort()) {
        try {
            if (written.startsWith('https://fonts.googleapis.com/')) {
                let css = (await download(written.replace(/&amp;/g, '&'))).toString('utf8');
                const fontUrls = [...new Set(css.match(FONT_FILE) || [])];
                if (!fontUrls.length) throw new Error('no font files listed');
                for (const fontUrl of fontUrls) {
                    const ext = path.extname(new URL(fontUrl).pathname) || '.woff2';
                    const target = `_a/fonts/${sha(fontUrl, 16)}${ext}`;
                    const font = await download(fontUrl);
                    await fs.mkdir(path.join(DIST, '_a', 'fonts'), { recursive: true });
                    await fs.writeFile(path.join(DIST, target), font);
                    css = css.split(fontUrl).join(`/${target}`);
                    bytes += font.byteLength;
                }
                const target = `_a/fonts/${sha(css, 10)}.css`;
                await fs.writeFile(path.join(DIST, target), css);
                replacements.set(written, `/${target}`);
            } else {
                const body = await download(written);
                const name = path.posix.basename(new URL(written).pathname);
                const target = `_a/vendor/${sha(body, 10)}/${name}`;
                await fs.mkdir(path.dirname(path.join(DIST, target)), { recursive: true });
                await fs.writeFile(path.join(DIST, target), body);
                replacements.set(written, `/${target}`);
                bytes += body.byteLength;
            }
        } catch (error) {
            failures.push(`${written.slice(0, 90)} (${error.message})`);
        }
    }
    return { replacements, failures, bytes };
}

async function main() {
    const started = Date.now();
    await fs.rm(DIST, { recursive: true, force: true });
    await fs.mkdir(DIST, { recursive: true });

    /* ---- 1. copy the site ---- */
    const rootFiles = [];
    for (const entry of await fs.readdir(ROOT, { withFileTypes: true })) {
        if (!entry.isFile() || entry.name.startsWith('.') || ROOT_SKIP.has(entry.name)) continue;
        if (!ROOT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) continue;
        rootFiles.push(entry.name);
        await copyInto(path.join(ROOT, entry.name), path.join(DIST, entry.name));
    }
    for (const dir of COPY_DIRS) {
        for (const file of await walk(path.join(ROOT, dir))) {
            // Local-only backups of re-encoded media never ship.
            if (/\.original\.[a-z0-9]+$/i.test(file) || /\.sb-/.test(file)) continue;
            await copyInto(file, path.join(DIST, path.relative(ROOT, file)));
        }
    }

    /* ---- 2. version = fingerprint of everything in asset/ ---- */
    const assetFiles = (await walk(path.join(DIST, 'asset'))).sort();
    const hash = createHash('sha256');
    for (const file of assetFiles) {
        hash.update(toPosix(path.relative(DIST, file)));
        hash.update(await fs.readFile(file));
    }
    // This script changes what ends up inside those files (addresses are
    // rewritten), so a change here must give a new version too.
    hash.update(await fs.readFile(fileURLToPath(import.meta.url)));
    const version = hash.digest('hex').slice(0, 10);
    const PIN = `/_a/${version}/`;
    const MEDIA_PIN = `/v/${version}/`;

    /* ---- 3. smaller WebP copies of PNG/JPG ---- */
    const { default: sharp } = await import('sharp');
    const webpFor = new Map(); // "asset/x.png" -> "asset/x.webp"
    let imageBytesBefore = 0;
    let imageBytesAfter = 0;
    for (const file of assetFiles) {
        const rel = toPosix(path.relative(DIST, file));
        const ext = path.extname(file).toLowerCase();
        if (!IMAGE_EXTENSIONS.has(ext)) continue;
        if (KEEP_ORIGINAL_FORMAT.some((pattern) => pattern.test(rel))) continue;
        const source = await fs.readFile(file);
        if (source.byteLength < WEBP_MIN_BYTES) continue;
        const webpRel = rel.replace(/\.[^.]+$/, '.webp');
        // Never overwrite a hand-made .webp that already sits next to it.
        try { await fs.access(path.join(ROOT, webpRel)); continue; } catch { /* free */ }
        let webp;
        try {
            webp = await sharp(source)
                .webp({ quality: 90, alphaQuality: 100, effort: 5, smartSubsample: true })
                .toBuffer();
        } catch (error) {
            console.warn(`  skipped ${rel}: ${error.message}`);
            continue;
        }
        if (webp.byteLength > source.byteLength * (1 - WEBP_MIN_SAVING)) continue;
        await fs.writeFile(path.join(DIST, webpRel), webp);
        webpFor.set(rel, webpRel);
        imageBytesBefore += source.byteLength;
        imageBytesAfter += webp.byteLength;
    }

    /* ---- 4. rewrite references inside text files ---- */
    const webpRules = [...webpFor.entries()].flatMap(([from, to]) => {
        const variants = new Map([[from, to]]);
        if (from.includes(' ')) variants.set(from.replace(/ /g, '%20'), to.replace(/ /g, '%20'));
        return [...variants.entries()].map(([a, b]) => ({
            // the path, not followed by more filename characters
            pattern: new RegExp(`${escapeRegExp(a)}(?![A-Za-z0-9_.-])`, 'g'),
            to: b
        }));
    });
    const mediaAlternation = [...MEDIA_EXTENSIONS].join('|');
    const pinnedMedia = new RegExp(
        `${escapeRegExp(PIN)}(asset/[^"'\`<>()\\s?#]+\\.(?:${mediaAlternation}))(?![A-Za-z0-9])`,
        'gi'
    );
    // src="asset/…", href='asset/…', poster=…, url(asset/…) and friends.
    const relativeAttr = /((?:\b(?:src|href|poster|data-src|data-poster|content)\s*=\s*["'])|(?:url\(\s*["']?))(?:\.\/)?(asset\/)/gi;
    const hintLink = /[ \t]*<link\b[^>]*\brel=["'](?:preconnect|dns-prefetch)["'][^>]*\bhref=["']https:\/\/(?:cdn\.jsdelivr\.net|aaditxn13\.github\.io)[^"']*["'][^>]*>[ \t]*\r?\n?/gi;

    const textFiles = [];
    for (const file of await walk(DIST)) {
        if (!TEXT_EXTENSIONS.has(path.extname(file).toLowerCase())) continue;
        if ((await fs.stat(file)).size > MAX_TEXT_BYTES) continue;
        textFiles.push(file);
    }
    const external = await localiseExternal(textFiles);
    // Longest first, so one address that begins like another is not cut short.
    const externalRules = [...external.replacements.entries()].sort((a, b) => b[0].length - a[0].length);

    function rewrite(text, relPath) {
        const ext = path.extname(relPath).toLowerCase();
        let out = text;
        if (ext === '.html') out = out.replace(hintLink, '');
        for (const [from, to] of externalRules) out = out.split(from).join(to);
        // The "connect early to Google Fonts" hints are only useful while a
        // page still loads something from there.
        if (ext === '.html' && !out.includes('https://fonts.googleapis.com/css')) out = out.replace(FONT_HINT, '');
        for (const prefix of CDN_PREFIXES) out = out.replace(prefix, PIN);
        // Pages and root stylesheets sit at the top level, so "asset/…" there
        // means "/asset/…". Stylesheets inside asset/ use paths relative to
        // themselves and are left alone.
        const topLevel = !relPath.includes('/');
        if (topLevel && (ext === '.html' || ext === '.css')) {
            out = out.replace(relativeAttr, (_, lead, assetDir) => `${lead}${PIN}${assetDir}`);
        }
        for (const rule of webpRules) out = out.replace(rule.pattern, rule.to);
        out = out.replace(pinnedMedia, (_, rest) => `${MEDIA_PIN}${rest}`);
        return out;
    }

    let rewrittenFiles = 0;
    for (const file of textFiles) {
        const rel = toPosix(path.relative(DIST, file));
        const before = await fs.readFile(file, 'utf8');
        let after = rewrite(before, rel);
        if (rel === 'asset/head-boot.js') {
            after = `window.ASSET_BASE_URL=${JSON.stringify(PIN)};window.VIDEO_BASE_URL=${JSON.stringify(MEDIA_PIN)};\n${after}`;
        }
        if (after !== before) {
            await fs.writeFile(file, after);
            rewrittenFiles += 1;
        }
    }

    /* ---- 5. versioned copy of asset/ (everything except video/audio) ---- */
    let pinnedCount = 0;
    for (const file of await walk(path.join(DIST, 'asset'))) {
        const ext = path.extname(file).slice(1).toLowerCase();
        if (MEDIA_EXTENSIONS.has(ext)) continue; // served through /v/ by the Worker
        await copyInto(file, path.join(DIST, '_a', version, path.relative(DIST, file)));
        pinnedCount += 1;
    }

    /* ---- 6. header rules ---- */
    // Pages, style.css, script.js and the other top-level files get no rule
    // here on purpose: Cloudflare then makes browsers check them on every
    // visit (a tiny "unchanged" answer when nothing changed). They name the
    // current /_a/<version>/ folder, and the previous folder disappears with
    // each publish, so a copy kept by the browser would point at files that
    // no longer exist.
    const headers = [
        '# Generated by scripts/build-cloudflare.mjs. Do not edit by hand.',
        '',
        '/*',
        '  X-Content-Type-Options: nosniff',
        '  Referrer-Policy: strict-origin-when-cross-origin',
        '',
        '# Versioned files: the address changes when the file changes.',
        '/_a/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '',
        '/analytics.html',
        '  Cache-Control: no-store',
        '  X-Robots-Tag: noindex, nofollow, noarchive',
        '  X-Frame-Options: DENY',
        '  Referrer-Policy: no-referrer',
        '',
        '/analytics-sw.js',
        '  Cache-Control: no-cache',
        '  Service-Worker-Allowed: /',
        '',
        '/analytics.webmanifest',
        '  Cache-Control: public, max-age=3600',
        '  Content-Type: application/manifest+json',
        ''
    ].join('\n');
    await fs.writeFile(path.join(DIST, '_headers'), headers);

    // Only these addresses run the server code (cloudflare/worker.js);
    // everything else is a plain file, which is free and unlimited.
    await fs.writeFile(
        path.join(DIST, '_routes.json'),
        `${JSON.stringify({
            version: 1,
            include: ['/api/*', '/analytics', '/analytics/', '/v/*', '/*.html'],
            exclude: []
        }, null, 4)}\n`
    );
    await fs.copyFile(path.join(ROOT, 'cloudflare', 'worker.js'), path.join(DIST, '_worker.js'));

    // Without a 404 page, Cloudflare Pages answers unknown addresses with the
    // home page. Use the repo's own 404.html if there is one.
    try {
        await fs.access(path.join(DIST, '404.html'));
    } catch {
        await fs.writeFile(path.join(DIST, '404.html'), NOT_FOUND_PAGE);
    }

    /* ---- 7. report + safety checks ---- */
    const all = await walk(DIST);
    let total = 0;
    let largest = { size: 0, file: '' };
    for (const file of all) {
        const { size } = await fs.stat(file);
        total += size;
        if (size > largest.size) largest = { size, file: toPosix(path.relative(DIST, file)) };
    }
    const leftovers = [];
    for (const file of all) {
        if (!TEXT_EXTENSIONS.has(path.extname(file).toLowerCase())) continue;
        const text = await fs.readFile(file, 'utf8');
        if (/https:\/\/(cdn\.jsdelivr\.net\/gh\/Aaditxn13|aaditxn13\.github\.io)\//i.test(text)) {
            leftovers.push(toPosix(path.relative(DIST, file)));
        }
    }

    console.log(`Cloudflare build ready in ${((Date.now() - started) / 1000).toFixed(1)}s`);
    console.log(`  asset version      ${version}`);
    console.log(`  files              ${all.length} (${mb(total)})`);
    console.log(`  largest file       ${largest.file} (${mb(largest.size)})`);
    console.log(`  WebP copies        ${webpFor.size} images, ${kb(imageBytesBefore)} -> ${kb(imageBytesAfter)}`);
    console.log(`  fonts + libraries  ${external.replacements.size} now served from this site (${kb(external.bytes)})`);
    for (const failure of external.failures) console.log(`  note: could not fetch, left as it was: ${failure}`);
    console.log(`  text files updated ${rewrittenFiles}, versioned files ${pinnedCount}`);
    if (leftovers.length) {
        console.log(`  note: old CDN addresses still mentioned in: ${leftovers.join(', ')}`);
    }
    if (largest.size > 25 * 1024 * 1024) {
        throw new Error(`${largest.file} is larger than Cloudflare's 25 MB per-file limit.`);
    }
    if (all.length > 20000) {
        throw new Error(`Too many files for Cloudflare (${all.length} > 20000).`);
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
