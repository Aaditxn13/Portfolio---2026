// Server code for the portfolio on Cloudflare Pages.
// The build copies this file to dist/_worker.js.
//
// Styles, scripts, images and fonts are served straight from Cloudflare's
// edge without running this code (see dist/_routes.json). This code handles:
//
//   /api/where               city + country for the corner note
//   /api/analytics/track     store one visitor event
//   /api/analytics/auth      dashboard sign-in
//   /api/analytics/logout    dashboard sign-out
//   /api/analytics           dashboard numbers (signed-in only)
//   /api/analytics/live      who is on the site right now (signed-in only)
//   /analytics               the dashboard page (same as /analytics.html)
//   /v/<version>/asset/...   video and audio, with byte-range support
//                            (needed by Safari; plain static files do not
//                            answer range requests)
//   /<page>.html             the pages, kept at their .html addresses
//                            (Pages would otherwise redirect /about.html
//                            to /about)
//
// Settings (Cloudflare dashboard > Pages project > Settings > Variables and Secrets):
//   ANALYTICS_PASSWORD   password for the /analytics dashboard (secret)
//   ANALYTICS_SECRET     optional signing secret; falls back to the password

const SESSION_COOKIE = "as_analytics_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24;
const DAY = 86_400_000;
const VALID_RANGES = new Set([7, 30, 90, 365]);

const ALLOWED_EVENTS = new Set([
    "page_view",
    "resume_open",
    "resume_download",
    "project_open",
    "outbound_click",
    "contact_click",
    "engaged_30s",
    "scroll_depth",
    // "Still here" signals for the dashboard's live view. They update one
    // row per visit in the presence table and are not stored as events.
    "heartbeat",
    "leave"
]);

// A visitor counts as "on the site right now" if their page said "still
// here" within this many seconds. Pages say so every 20 seconds while they
// are the tab being looked at (see asset/analytics.js).
const LIVE_WINDOW_SECONDS = 50;

const BOT_PATTERN = /bot|crawler|spider|headless|preview|facebookexternalhit|slurp/i;

const MEDIA_TYPES = {
    mp4: "video/mp4",
    m4v: "video/mp4",
    mov: "video/quicktime",
    webm: "video/webm",
    mp3: "audio/mpeg",
    m4a: "audio/mp4",
    wav: "audio/wav",
    ogg: "audio/ogg"
};

const encoder = new TextEncoder();

/* ---------- small helpers ---------- */

function json(data, status = 200, extraHeaders = {}) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Cache-Control": "no-store",
            "Content-Type": "application/json; charset=utf-8",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            ...extraHeaders
        }
    });
}

function toBase64Url(buffer) {
    let binary = "";
    new Uint8Array(buffer).forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret, value) {
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
    );
    return toBase64Url(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

// Compares two strings without leaking where they differ.
function safeEqual(left, right) {
    if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) {
        return false;
    }
    let diff = 0;
    for (let index = 0; index < left.length; index += 1) {
        diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
    }
    return diff === 0;
}

// Requests allowed per visitor address, per minute.
const LIMITS = { auth: 10, track: 40, read: 60 };

// Soft rate limit, counted in the database. The visitor's address is stored
// only as a one-way fingerprint. If counting fails the request is let through.
async function allowed(request, env, ctx, scope) {
    try {
        const address = request.headers.get("cf-connecting-ip") || "unknown";
        const fingerprint = (await hmac(getSecret(env) || "rate-limit", address)).slice(0, 22);
        const minute = Math.floor(Date.now() / 60_000);
        const row = await env.DB.prepare(
            `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
             ON CONFLICT(key) DO UPDATE SET
                 count = CASE WHEN window_start = excluded.window_start THEN count + 1 ELSE 1 END,
                 window_start = excluded.window_start
             RETURNING count`
        ).bind(`${scope}:${fingerprint}`, minute).first();
        // Now and then, clear out counters that are more than an hour old.
        if (Math.random() < 0.02) {
            ctx.waitUntil(
                env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?1")
                    .bind(minute - 60).run().catch(() => {})
            );
        }
        return !row || row.count <= LIMITS[scope];
    } catch {
        return true;
    }
}

function tooMany() {
    return json({ error: "Too many requests. Try again in a minute." }, 429, { "Retry-After": "60" });
}

/* ---------- dashboard session ---------- */

function getSecret(env) {
    return env.ANALYTICS_SECRET || env.ANALYTICS_PASSWORD || "";
}

function isAnalyticsConfigured(env) {
    return Boolean(env.ANALYTICS_PASSWORD && getSecret(env));
}

async function passwordMatches(env, candidate) {
    if (!isAnalyticsConfigured(env) || typeof candidate !== "string") return false;
    const secret = getSecret(env);
    const [expected, received] = await Promise.all([
        hmac(secret, env.ANALYTICS_PASSWORD),
        hmac(secret, candidate)
    ]);
    return safeEqual(expected, received);
}

function isLocal(request) {
    return ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname);
}

async function createSessionCookie(request, env) {
    const expiresAt = Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS;
    const value = `${expiresAt}.${await hmac(getSecret(env), String(expiresAt))}`;
    const secure = isLocal(request) ? "" : "; Secure";
    return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly${secure}; SameSite=Strict; Max-Age=${SESSION_DURATION_SECONDS}`;
}

function clearSessionCookie(request) {
    const secure = isLocal(request) ? "" : "; Secure";
    return `${SESSION_COOKIE}=; Path=/; HttpOnly${secure}; SameSite=Strict; Max-Age=0`;
}

async function hasValidSession(request, env) {
    if (!isAnalyticsConfigured(env)) return false;
    const cookieHeader = request.headers.get("cookie") || "";
    const cookies = Object.fromEntries(
        cookieHeader
            .split(";")
            .map((entry) => entry.trim().split("="))
            .filter(([key, value]) => key && value)
    );
    const session = cookies[SESSION_COOKIE];
    if (!session) return false;

    const [expiresAt, signature] = session.split(".");
    if (!expiresAt || !signature || Number(expiresAt) <= Math.floor(Date.now() / 1000)) {
        return false;
    }
    return safeEqual(await hmac(getSecret(env), expiresAt), signature);
}

/* ---------- /api/where ---------- */

function handleWhere(request) {
    if (request.method !== "GET") {
        return json({ error: "Method not allowed." }, 405, { Allow: "GET" });
    }
    // Cloudflare works out a rough location from the visitor's IP address at
    // its edge. Only the city name and two-letter country code are passed
    // back; nothing is stored or logged here.
    const city = String(request.cf?.city || "").slice(0, 80);
    const country = String(request.cf?.country || "").slice(0, 2).toUpperCase();
    return new Response(JSON.stringify({ city, country }), {
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff"
        }
    });
}

/* ---------- /api/analytics/track ---------- */

function cleanText(value, maxLength = 180) {
    if (typeof value !== "string") return "";
    return value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, maxLength);
}

function cleanPath(value) {
    const path = cleanText(value, 220);
    if (!path.startsWith("/") || path.startsWith("//")) return "/";
    return path.split("?")[0].split("#")[0] || "/";
}

function cleanId(value) {
    const id = cleanText(value, 80);
    return /^[a-zA-Z0-9_-]{8,80}$/.test(id) ? id : "";
}

function classifyDevice(userAgent) {
    if (/ipad|tablet|kindle/i.test(userAgent)) return "Tablet";
    if (/mobile|iphone|android/i.test(userAgent)) return "Mobile";
    return "Desktop";
}

function classifyBrowser(userAgent) {
    if (/edg\//i.test(userAgent)) return "Edge";
    if (/firefox\//i.test(userAgent)) return "Firefox";
    if (/chrome\//i.test(userAgent) && !/edg\//i.test(userAgent)) return "Chrome";
    if (/safari\//i.test(userAgent) && !/chrome\//i.test(userAgent)) return "Safari";
    return "Other";
}

function safeReferrer(value) {
    const referrer = cleanText(value, 320);
    if (!referrer) return "Direct";
    try {
        const url = new URL(referrer);
        return `${url.hostname}${url.pathname === "/" ? "" : url.pathname}`.slice(0, 180);
    } catch {
        return "Direct";
    }
}

let regionNames;
function countryName(code) {
    if (!code) return "Unknown";
    try {
        regionNames = regionNames || new Intl.DisplayNames(["en"], { type: "region" });
        return regionNames.of(code) || code;
    } catch {
        return code;
    }
}

async function handleTrack(request, env, ctx) {
    if (request.method !== "POST") {
        return new Response(null, {
            status: 405,
            headers: { Allow: "POST", "Cache-Control": "no-store" }
        });
    }

    const userAgent = cleanText(request.headers.get("user-agent") || "", 320);
    if (!userAgent || BOT_PATTERN.test(userAgent)) {
        return new Response(null, { status: 204 });
    }

    if (!(await allowed(request, env, ctx, "track"))) return tooMany();

    let payload;
    try {
        const raw = await request.text();
        if (raw.length > 12_000) throw new Error("Payload too large");
        payload = JSON.parse(raw);
    } catch {
        return json({ error: "Invalid event." }, 400);
    }

    const eventName = cleanText(payload?.event, 40);
    const visitorId = cleanId(payload?.visitorId);
    const sessionId = cleanId(payload?.sessionId);
    if (!ALLOWED_EVENTS.has(eventName) || !visitorId || !sessionId) {
        return json({ error: "Invalid event." }, 400);
    }

    const countryCode = cleanText(String(request.cf?.country || ""), 4).toUpperCase();
    const value = Number.isFinite(Number(payload?.value))
        ? Math.max(0, Math.min(100, Number(payload.value)))
        : null;

    const visit = {
        sessionId,
        visitorId,
        path: cleanPath(payload?.path),
        now: new Date().toISOString(),
        device: classifyDevice(userAgent),
        browser: classifyBrowser(userAgent),
        country: cleanText(countryName(countryCode), 80),
        city: cleanText(String(request.cf?.city || ""), 80),
        referrer: safeReferrer(payload?.referrer)
    };

    if (eventName === "heartbeat" || eventName === "leave") {
        try {
            await withPresenceTable(env, () =>
                (eventName === "leave" ? presenceLeave(env, visit) : presenceSeen(env, visit)).run()
            );
        } catch (error) {
            console.error("Presence write failed", error);
        }
        return new Response(null, {
            status: 204,
            headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
        });
    }

    if (eventName === "page_view") {
        // Show up in the live view the moment a page opens. Not waited for:
        // the page view itself is what must be stored.
        ctx.waitUntil(
            withPresenceTable(env, () => presenceSeen(env, visit).run())
                .then(() => (Math.random() < 0.05
                    ? env.DB.prepare("DELETE FROM presence WHERE last_seen < ?1")
                        .bind(new Date(Date.now() - 2 * DAY).toISOString()).run()
                    : null))
                .catch((error) => console.error("Presence write failed", error))
        );
    }

    try {
        await env.DB.prepare(
            `INSERT INTO events
                (id, event, timestamp, visitor_id, session_id, path, title, referrer,
                 target, value, device, browser, country, country_code, city)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)`
        ).bind(
            crypto.randomUUID(),
            eventName,
            new Date().toISOString(),
            visitorId,
            sessionId,
            cleanPath(payload?.path),
            cleanText(payload?.title, 140),
            safeReferrer(payload?.referrer),
            cleanText(payload?.target, 220),
            value,
            classifyDevice(userAgent),
            classifyBrowser(userAgent),
            cleanText(countryName(countryCode), 80),
            countryCode,
            cleanText(String(request.cf?.city || ""), 80)
        ).run();
    } catch (error) {
        console.error("Analytics write failed", error);
        return json({ error: "Event could not be stored." }, 503);
    }

    return new Response(null, {
        status: 204,
        headers: {
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
        }
    });
}

/* ---------- who is on the site right now ---------- */

// One row per visit (a browser tab's session): the page it is on, when it was
// last heard from, and how long it has been looked at in total.
const PRESENCE_TABLE = `CREATE TABLE IF NOT EXISTS presence (
    session_id     TEXT PRIMARY KEY,
    visitor_id     TEXT NOT NULL,
    path           TEXT NOT NULL DEFAULT '/',
    started_at     TEXT NOT NULL,
    last_seen      TEXT NOT NULL,
    active_seconds INTEGER NOT NULL DEFAULT 0,
    away           INTEGER NOT NULL DEFAULT 0,
    device         TEXT NOT NULL DEFAULT '',
    browser        TEXT NOT NULL DEFAULT '',
    country        TEXT NOT NULL DEFAULT 'Unknown',
    city           TEXT NOT NULL DEFAULT '',
    referrer       TEXT NOT NULL DEFAULT 'Direct'
)`;

// Runs a presence query; if the table is not there yet (first use after this
// feature was published), creates it and tries once more.
async function withPresenceTable(env, run) {
    try {
        return await run();
    } catch (error) {
        if (!/no such table/i.test(String(error?.message || error))) throw error;
        await env.DB.prepare(PRESENCE_TABLE).run();
        return await run();
    }
}

// Seconds between the stored "last heard from" and this signal, counted as
// time spent on the site only if the visitor was here and the gap is short
// (a longer gap means the tab was closed or asleep in between).
const presenceGap = (now) => `CASE
    WHEN presence.away = 0
     AND (julianday(${now}) - julianday(presence.last_seen)) * 86400 BETWEEN 0 AND 60
    THEN CAST(ROUND((julianday(${now}) - julianday(presence.last_seen)) * 86400) AS INTEGER)
    ELSE 0 END`;

function presenceSeen(env, visit) {
    return env.DB.prepare(
        `INSERT INTO presence
            (session_id, visitor_id, path, started_at, last_seen, device, browser, country, city, referrer)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
         ON CONFLICT(session_id) DO UPDATE SET
             active_seconds = presence.active_seconds + ${presenceGap("?5")},
             path = excluded.path,
             last_seen = excluded.last_seen,
             away = 0`
    ).bind(
        visit.sessionId, visit.visitorId, visit.path, visit.now, visit.now,
        visit.device, visit.browser, visit.country, visit.city, visit.referrer
    );
}

// The tab was closed, hidden or moved to another page. Only counts if the
// visit is still on the page that is being left: a "leave" from the previous
// page can arrive after the next page has already said hello.
function presenceLeave(env, visit) {
    return env.DB.prepare(
        `UPDATE presence
            SET active_seconds = presence.active_seconds + ${presenceGap("?3")},
                last_seen = ?3,
                away = 1
          WHERE session_id = ?1 AND path = ?2`
    ).bind(visit.sessionId, visit.path, visit.now);
}

async function handleLive(request, env, ctx) {
    if (request.method !== "GET") {
        return json({ error: "Method not allowed." }, 405, { Allow: "GET" });
    }
    if (!(await allowed(request, env, ctx, "read"))) return tooMany();
    if (!isAnalyticsConfigured(env)) {
        return json({ error: "Analytics is not configured.", code: "NOT_CONFIGURED" }, 503);
    }
    if (!(await hasValidSession(request, env))) {
        return json({ error: "Authentication required.", code: "UNAUTHORIZED" }, 401);
    }

    const now = Date.now();
    let rows = [];
    try {
        const result = await env.DB.prepare(
            `SELECT visitor_id AS visitorId, path, started_at AS startedAt, last_seen AS lastSeen,
                    active_seconds AS activeSeconds, device, browser, country, city, referrer
               FROM presence
              WHERE away = 0 AND last_seen >= ?1
              ORDER BY last_seen DESC`
        ).bind(new Date(now - LIVE_WINDOW_SECONDS * 1000).toISOString()).all();
        rows = result.results || [];
    } catch (error) {
        // No one has visited since the live view was added: nothing to show.
        if (!/no such table/i.test(String(error?.message || error))) {
            console.error("Presence read failed", error);
            return json({ error: "Live visitors could not be loaded." }, 503);
        }
    }

    // One entry per person: someone with two tabs open is still one visitor.
    // Their most recently active tab is the one shown.
    const people = new Map();
    for (const row of rows) {
        const sinceLast = Math.max(0, Math.round((now - Date.parse(row.lastSeen)) / 1000));
        const seconds = (row.activeSeconds || 0) + Math.min(sinceLast, LIVE_WINDOW_SECONDS);
        const known = people.get(row.visitorId);
        if (known) {
            known.activeSeconds += seconds;
            continue;
        }
        people.set(row.visitorId, {
            visitorId: row.visitorId.slice(0, 8),
            page: pageLabel(row.path),
            activeSeconds: seconds,
            startedAt: row.startedAt,
            country: row.country || "Unknown",
            city: row.city || "",
            device: row.device || "Unknown",
            browser: row.browser || "Unknown",
            referrer: referrerLabel(row.referrer)
        });
    }

    return json({
        generatedAt: new Date(now).toISOString(),
        activeNow: people.size,
        visitors: [...people.values()]
    });
}

/* ---------- /api/analytics/auth + logout ---------- */

async function handleAuth(request, env, ctx) {
    if (request.method === "GET") {
        return json({ configured: isAnalyticsConfigured(env) });
    }
    if (request.method !== "POST") {
        return json({ error: "Method not allowed." }, 405, { Allow: "GET, POST" });
    }
    if (!(await allowed(request, env, ctx, "auth"))) return tooMany();

    if (!isAnalyticsConfigured(env)) {
        return json({
            error: "Analytics is not configured. Set ANALYTICS_PASSWORD in Cloudflare."
        }, 503);
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return json({ error: "Enter your dashboard password." }, 400);
    }

    if (!(await passwordMatches(env, body?.password))) {
        return json({ error: "That password is not correct." }, 401);
    }

    return json(
        { authenticated: true },
        200,
        { "Set-Cookie": await createSessionCookie(request, env) }
    );
}

function handleLogout(request) {
    if (request.method !== "POST") {
        return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
    }
    return json(
        { authenticated: false },
        200,
        { "Set-Cookie": clearSessionCookie(request) }
    );
}

/* ---------- /api/analytics (dashboard numbers) ---------- */

function increment(map, key, amount = 1) {
    const label = key || "Unknown";
    map.set(label, (map.get(label) || 0) + amount);
}

function ranked(map, limit = 8) {
    return [...map.entries()]
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
        .slice(0, limit);
}

// The name the dashboard shows for each page, instead of its file name.
const PAGE_NAMES = {
    "": "Home",
    "index": "Home",
    "about": "About",
    "play": "Play",
    "project-1": "Zapp Account case study",
    "project-2": "Growth campaigns case study",
    "project-4": "PayZapp x IPL case study"
};

function pageLabel(path) {
    const key = path.replace(/^\//, "").replace(/\/$/, "").replace(/\.html$/, "");
    if (PAGE_NAMES[key]) return PAGE_NAMES[key];
    return path
        .replace(/^\//, "")
        .replace(/\.html$/, "")
        .replace(/-/g, " ")
        .replace(/\b\w/g, (character) => character.toUpperCase());
}

function referrerLabel(referrer) {
    if (!referrer || referrer === "Direct") return "Direct";
    return referrer.split("/")[0].replace(/^www\./, "");
}

// The report is put together by the database, not by this code. With a
// year of history, loading every event into the Worker would not fit in the
// processing time a free Cloudflare plan allows per request.
async function buildReport(env, days) {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - days + 1);
    const cutoff = start.toISOString();
    const db = env.DB;

    const [totalsResult, dailyResult, viewsResult, visitorsResult] = await db.batch([
        db.prepare(
            `SELECT COUNT(DISTINCT CASE WHEN event = 'page_view' THEN visitor_id END) AS visitors,
                    COUNT(DISTINCT CASE WHEN event = 'page_view' THEN session_id END) AS sessions,
                    COALESCE(SUM(event = 'page_view'), 0) AS pageViews,
                    COALESCE(SUM(event = 'resume_download'), 0) AS resumeDownloads,
                    COUNT(DISTINCT CASE WHEN event = 'resume_download' THEN visitor_id END) AS downloaders,
                    COUNT(DISTINCT CASE WHEN event = 'engaged_30s' THEN session_id END) AS engagedSessions
               FROM events
              WHERE timestamp >= ?1`
        ).bind(cutoff),
        db.prepare(
            `SELECT substr(timestamp, 1, 10) AS date,
                    SUM(event = 'page_view') AS views,
                    COUNT(DISTINCT CASE WHEN event = 'page_view' THEN visitor_id END) AS visitors,
                    SUM(event = 'resume_download') AS downloads
               FROM events
              WHERE timestamp >= ?1
              GROUP BY date`
        ).bind(cutoff),
        // Page views counted per combination of the things the report breaks
        // them down by. A few hundred rows, however many views there are.
        db.prepare(
            `SELECT path, referrer, country, device, browser, COUNT(*) AS views
               FROM events
              WHERE timestamp >= ?1 AND event = 'page_view'
              GROUP BY path, referrer, country, device, browser`
        ).bind(cutoff),
        db.prepare(
            `SELECT visitor_id AS visitorId,
                    MIN(timestamp) AS firstSeen,
                    MAX(timestamp) AS lastSeen,
                    COUNT(DISTINCT session_id) AS sessions,
                    SUM(event = 'page_view') AS pageViews,
                    MAX(event = 'resume_download') AS resumeDownloaded,
                    MAX(event = 'engaged_30s') AS engaged
               FROM events
              WHERE timestamp >= ?1
              GROUP BY visitor_id
              ORDER BY lastSeen DESC, firstSeen ASC
              LIMIT 80`
        ).bind(cutoff)
    ]);

    const totals = totalsResult.results?.[0] || {};
    const visitorRows = visitorsResult.results || [];

    const timelineMap = new Map();
    for (let index = 0; index < days; index += 1) {
        const date = new Date(start.getTime() + index * DAY).toISOString().slice(0, 10);
        timelineMap.set(date, { date, views: 0, visitors: 0, downloads: 0 });
    }
    for (const row of dailyResult.results || []) {
        const day = timelineMap.get(row.date);
        if (!day) continue;
        day.views = row.views || 0;
        day.visitors = row.visitors || 0;
        day.downloads = row.downloads || 0;
    }

    const pages = new Map();
    const referrers = new Map();
    const countries = new Map();
    const devices = new Map();
    const browsers = new Map();
    for (const row of viewsResult.results || []) {
        increment(pages, pageLabel(row.path), row.views);
        increment(referrers, referrerLabel(row.referrer), row.views);
        increment(countries, row.country, row.views);
        increment(devices, row.device, row.views);
        increment(browsers, row.browser, row.views);
    }

    // Details for the listed visitors only: where each one first arrived
    // from, and which pages they looked at, in the order they opened them.
    const firstEvent = new Map();
    const pagesSeen = new Map();
    if (visitorRows.length) {
        const ids = visitorRows.map((row) => row.visitorId);
        const marks = ids.map((_, index) => `?${index + 2}`).join(", ");
        const [firstResult, pagesResult] = await db.batch([
            db.prepare(
                `SELECT visitor_id AS visitorId, MIN(timestamp) AS firstSeen,
                        country, city, device, browser, referrer
                   FROM events
                  WHERE timestamp >= ?1 AND visitor_id IN (${marks})
                  GROUP BY visitor_id`
            ).bind(cutoff, ...ids),
            db.prepare(
                `SELECT visitor_id AS visitorId, path, MIN(timestamp) AS firstView
                   FROM events
                  WHERE timestamp >= ?1 AND event = 'page_view' AND visitor_id IN (${marks})
                  GROUP BY visitor_id, path
                  ORDER BY firstView`
            ).bind(cutoff, ...ids)
        ]);
        for (const row of firstResult.results || []) firstEvent.set(row.visitorId, row);
        for (const row of pagesResult.results || []) {
            if (!pagesSeen.has(row.visitorId)) pagesSeen.set(row.visitorId, new Set());
            pagesSeen.get(row.visitorId).add(pageLabel(row.path));
        }
    }

    const recentVisitors = visitorRows.map((row) => {
        const first = firstEvent.get(row.visitorId) || {};
        return {
            visitorId: row.visitorId.slice(0, 8),
            firstSeen: row.firstSeen,
            lastSeen: row.lastSeen,
            sessions: row.sessions || 0,
            pages: [...(pagesSeen.get(row.visitorId) || [])],
            pageViews: row.pageViews || 0,
            country: first.country || "Unknown",
            city: first.city || "",
            device: first.device || "Unknown",
            browser: first.browser || "Unknown",
            referrer: referrerLabel(first.referrer),
            resumeDownloaded: Boolean(row.resumeDownloaded),
            engaged: Boolean(row.engaged)
        };
    });

    const visitors = totals.visitors || 0;
    return {
        generatedAt: new Date().toISOString(),
        range: days,
        metrics: {
            visitors,
            sessions: totals.sessions || 0,
            pageViews: totals.pageViews || 0,
            resumeDownloads: totals.resumeDownloads || 0,
            downloadRate: visitors
                ? Number((((totals.downloaders || 0) / visitors) * 100).toFixed(1))
                : 0,
            engagedSessions: totals.engagedSessions || 0
        },
        timeline: [...timelineMap.values()],
        topPages: ranked(pages),
        referrers: ranked(referrers),
        countries: ranked(countries),
        devices: ranked(devices, 4),
        browsers: ranked(browsers, 6),
        recentVisitors
    };
}

async function handleReport(request, env, ctx, url) {
    if (request.method !== "GET") {
        return json({ error: "Method not allowed." }, 405, { Allow: "GET" });
    }
    if (!(await allowed(request, env, ctx, "read"))) return tooMany();
    if (!isAnalyticsConfigured(env)) {
        return json({ error: "Analytics is not configured.", code: "NOT_CONFIGURED" }, 503);
    }
    if (!(await hasValidSession(request, env))) {
        return json({ error: "Authentication required.", code: "UNAUTHORIZED" }, 401);
    }

    const requestedDays = Number(url.searchParams.get("days") || 30);
    const days = VALID_RANGES.has(requestedDays) ? requestedDays : 30;

    try {
        return json(await buildReport(env, days));
    } catch (error) {
        console.error("Analytics read failed", error);
        return json({ error: "Analytics data could not be loaded." }, 503);
    }
}

/* ---------- /analytics (dashboard page) ---------- */

async function handleAnalyticsPage(request, env, url) {
    const page = await env.ASSETS.fetch(new Request(new URL("/analytics", url), {
        method: request.method === "HEAD" ? "HEAD" : "GET",
        headers: { Accept: request.headers.get("accept") || "text/html" }
    }));
    const headers = new Headers(page.headers);
    headers.set("Cache-Control", "no-store");
    headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    headers.set("X-Frame-Options", "DENY");
    headers.set("Referrer-Policy", "no-referrer");
    return new Response(page.body, { status: page.status, headers });
}

/* ---------- pages at their .html addresses ---------- */

const PAGE_REDIRECTS = { "/project-3.html": "/project-4.html" };

async function handlePage(request, env, url) {
    if (PAGE_REDIRECTS[url.pathname]) {
        return Response.redirect(new URL(PAGE_REDIRECTS[url.pathname], url).toString(), 301);
    }
    // Cloudflare Pages keeps each page under its name without ".html".
    // Fetch that copy and answer at the address the visitor asked for.
    const target = new URL(url);
    target.pathname = url.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
    return env.ASSETS.fetch(new Request(target, request));
}

/* ---------- /v/<version>/asset/... (video and audio) ---------- */

function parseRange(header, size) {
    const match = /^bytes=(\d*)-(\d*)$/.exec((header || "").trim());
    if (!match || (match[1] === "" && match[2] === "")) return null;
    let start;
    let end;
    if (match[1] === "") {
        const suffix = Number(match[2]);
        if (!suffix) return "invalid";
        start = Math.max(size - suffix, 0);
        end = size - 1;
    } else {
        start = Number(match[1]);
        end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
    }
    if (start > end || start >= size) return "invalid";
    return { start, end };
}

async function handleMedia(request, env, url) {
    if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const assetPath = url.pathname.replace(/^\/v\/[^/]+\//, "/");
    const extension = (/\.([a-z0-9]+)$/i.exec(assetPath) || [])[1]?.toLowerCase() || "";
    if (!assetPath.startsWith("/asset/") || !MEDIA_TYPES[extension]) {
        return new Response("Not found", { status: 404 });
    }

    const asset = await env.ASSETS.fetch(new Request(new URL(assetPath, url), { method: "GET" }));
    if (asset.status !== 200) {
        return new Response("Not found", { status: 404 });
    }

    const etag = asset.headers.get("etag") || "";
    const baseHeaders = {
        "Content-Type": MEDIA_TYPES[extension],
        "Accept-Ranges": "bytes",
        // The <version> part of the URL changes whenever any asset changes,
        // so this response can be kept forever.
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff"
    };
    if (etag) baseHeaders.ETag = etag;

    if (etag && request.headers.get("if-none-match") === etag) {
        return new Response(null, { status: 304, headers: baseHeaders });
    }

    const body = await asset.arrayBuffer();
    const size = body.byteLength;
    const range = parseRange(request.headers.get("range"), size);

    if (range === "invalid") {
        return new Response(null, {
            status: 416,
            headers: { ...baseHeaders, "Content-Range": `bytes */${size}` }
        });
    }

    if (!range) {
        return new Response(request.method === "HEAD" ? null : body, {
            status: 200,
            headers: { ...baseHeaders, "Content-Length": String(size) }
        });
    }

    const length = range.end - range.start + 1;
    return new Response(request.method === "HEAD" ? null : body.slice(range.start, range.end + 1), {
        status: 206,
        headers: {
            ...baseHeaders,
            "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
            "Content-Length": String(length)
        }
    });
}

/* ---------- router ---------- */

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        const path = url.pathname;

        try {
            if (path === "/api/where") return handleWhere(request);
            if (path === "/api/analytics/track") return await handleTrack(request, env, ctx);
            if (path === "/api/analytics/auth") return await handleAuth(request, env, ctx);
            if (path === "/api/analytics/logout") return handleLogout(request);
            if (path === "/api/analytics/live") return await handleLive(request, env, ctx);
            if (path === "/api/analytics") return await handleReport(request, env, ctx, url);
            if (path.startsWith("/api/")) return json({ error: "Not found." }, 404);
            if (path === "/analytics" || path === "/analytics/" || path === "/analytics.html") {
                return await handleAnalyticsPage(request, env, url);
            }
            if (path.startsWith("/v/")) return await handleMedia(request, env, url);
            if (path.endsWith(".html")) return await handlePage(request, env, url);
        } catch (error) {
            console.error("Worker error", error);
            return json({ error: "Something went wrong." }, 500);
        }

        return env.ASSETS.fetch(request);
    }
};
