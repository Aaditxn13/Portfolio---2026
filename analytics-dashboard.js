(function analyticsDashboard() {
    "use strict";

    window.__pulseStarted = true;

    var state = {
        days: 30,
        loading: false
    };

    // How long to wait for the server before giving up and saying so.
    var REQUEST_TIMEOUT_MS = 12000;

    var authScreen = document.getElementById("auth-screen");
    var authDescription = document.getElementById("auth-description");
    var loginForm = document.getElementById("login-form");
    var loginMessage = document.getElementById("login-message");
    var setupNote = document.getElementById("setup-note");
    var reachNote = document.getElementById("reach-note");
    var dashboard = document.getElementById("dashboard");
    var errorBanner = document.getElementById("error-banner");
    var errorMessage = document.getElementById("error-message");
    var updatedLabel = document.getElementById("updated-label");
    var rangeSelect = document.getElementById("range-select");
    var deferredInstallPrompt = null;

    function updateConnectionStatus() {
        var status = document.getElementById("connection-status");
        if (!status) return;
        var online = navigator.onLine;
        status.classList.toggle("is-offline", !online);
        status.querySelector("span").textContent = online ? "Live" : "Offline";
    }

    function isRunningStandalone() {
        return window.matchMedia("(display-mode: standalone)").matches ||
            window.navigator.standalone === true;
    }

    function syncInstallButtons(show) {
        document.querySelectorAll("[data-install-app]").forEach(function (button) {
            button.hidden = !show || isRunningStandalone();
        });
    }

    window.addEventListener("beforeinstallprompt", function (event) {
        event.preventDefault();
        deferredInstallPrompt = event;
        syncInstallButtons(true);
    });

    window.addEventListener("appinstalled", function () {
        deferredInstallPrompt = null;
        syncInstallButtons(false);
    });

    document.querySelectorAll("[data-install-app]").forEach(function (button) {
        button.addEventListener("click", async function () {
            if (!deferredInstallPrompt) return;
            deferredInstallPrompt.prompt();
            await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            syncInstallButtons(false);
        });
    });

    window.addEventListener("online", function () {
        updateConnectionStatus();
        if (!dashboard.hidden) loadData();
    });
    window.addEventListener("offline", updateConnectionStatus);
    updateConnectionStatus();

    if ("serviceWorker" in navigator) {
        window.addEventListener("load", function () {
            navigator.serviceWorker.register("/analytics-sw.js", { scope: "/" }).catch(function () {
                /* Installation support is optional; analytics remains usable in the browser. */
            });
        });
    }

    // The first check could not reach the server at all: say so on the
    // sign-in screen, with a way to try again, instead of waiting forever.
    function showUnreachable() {
        dashboard.hidden = true;
        authScreen.hidden = false;
        loginForm.hidden = true;
        setupNote.hidden = true;
        reachNote.hidden = false;
        authDescription.textContent = "Could not reach your dashboard.";
        document.getElementById("reach-message").textContent =
            "This connection did not get an answer from the site. It is usually this network or an ad or tracker blocker. Try again, turn the blocker off for this site, or open the page on your phone's mobile data.";
    }

    function showLogin(message) {
        dashboard.hidden = true;
        authScreen.hidden = false;
        setupNote.hidden = true;
        reachNote.hidden = true;
        loginForm.hidden = false;
        authDescription.textContent = message || "Enter your dashboard password to continue.";
        window.setTimeout(function () {
            document.getElementById("dashboard-password").focus();
        }, 50);
    }

    function showSetup() {
        dashboard.hidden = true;
        authScreen.hidden = false;
        loginForm.hidden = true;
        reachNote.hidden = true;
        setupNote.hidden = false;
        authDescription.textContent = "One small setup step is needed before this dashboard can receive private data.";
    }

    function showDashboard() {
        authScreen.hidden = true;
        dashboard.hidden = false;
    }

    function setLoading(loading) {
        state.loading = loading;
        document.getElementById("refresh-button").disabled = loading;
        if (loading) {
            errorBanner.hidden = true;
            updatedLabel.textContent = "Loading the latest activity…";
        }
    }

    function formatNumber(value) {
        return new Intl.NumberFormat().format(Number(value) || 0);
    }

    function formatRelativeTime(value) {
        var milliseconds = Date.now() - new Date(value).getTime();
        var minutes = Math.max(0, Math.round(milliseconds / 60_000));
        if (minutes < 1) return "Just now";
        if (minutes < 60) return minutes + "m ago";
        var hours = Math.round(minutes / 60);
        if (hours < 24) return hours + "h ago";
        var days = Math.round(hours / 24);
        return days + "d ago";
    }

    function text(value) {
        return String(value == null ? "" : value);
    }

    function clearLoading(element) {
        element.classList.remove("is-loading");
        element.innerHTML = "";
    }

    function renderMetrics(metrics) {
        document.querySelectorAll("[data-metric]").forEach(function (element) {
            var key = element.getAttribute("data-metric");
            element.textContent = formatNumber(metrics[key]);
            element.classList.remove("skeleton-text");
        });
        document.querySelector("[data-metric-note='downloadRate']").textContent =
            (metrics.downloadRate || 0) + "% of visitors";
    }

    // A round number for the top of the chart, a multiple of 4 so the three
    // lines below it are whole numbers too (4, 8, 20, 40, 100, 200 ...).
    function niceTop(max) {
        var steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];
        for (var index = 0; index < steps.length; index += 1) {
            if (steps[index] * 4 >= max) return steps[index] * 4;
        }
        return Math.ceil(max / 40000) * 40000;
    }

    function dayDate(day) {
        return new Date(day.date + "T12:00:00");
    }

    function shortDate(date) {
        return date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
    }

    function plural(count, word) {
        return formatNumber(count) + " " + word + (count === 1 ? "" : "s");
    }

    var lastTimeline = null;

    function renderTimeline(timeline) {
        lastTimeline = timeline;
        var chart = document.getElementById("timeline-chart");
        clearLoading(chart);
        var weekly = state.days > 90;
        var visible = timeline;
        if (weekly) {
            visible = [];
            for (var index = 0; index < timeline.length; index += 7) {
                var week = timeline.slice(index, index + 7);
                visible.push({
                    date: week[0].date,
                    views: week.reduce(function (sum, day) { return sum + day.views; }, 0),
                    visitors: week.reduce(function (sum, day) { return sum + day.visitors; }, 0)
                });
            }
        }
        var max = Math.max.apply(null, visible.map(function (day) {
            return Math.max(day.views, day.visitors);
        }).concat([1]));
        var top = niceTop(max);

        // Numbers up the left side: the top of the chart, the three lines, zero.
        var axisY = document.createElement("div");
        axisY.className = "timeline-y";
        axisY.setAttribute("aria-hidden", "true");
        [1, 0.75, 0.5, 0.25, 0].forEach(function (share) {
            var mark = document.createElement("span");
            mark.textContent = formatNumber(top * share);
            mark.style.top = ((1 - share) * 100) + "%";
            axisY.appendChild(mark);
        });
        axisY.style.width = formatNumber(top).length + "ch";

        var plot = document.createElement("div");
        plot.className = "timeline-plot";
        var axisX = document.createElement("div");
        axisX.className = "timeline-x";
        axisX.setAttribute("aria-hidden", "true");
        var tip = document.createElement("div");
        tip.className = "timeline-tip";
        tip.hidden = true;

        chart.append(axisY, plot, axisX);

        // Dates along the bottom: as many as fit without touching, counted
        // back from the latest day so the newest bar always has its date.
        var room = Math.max(2, Math.floor((plot.clientWidth || 600) / 54));
        var every = Math.max(1, Math.ceil(visible.length / room));

        function showTip(group, day) {
            var date = dayDate(day);
            var when = weekly
                ? "Week of " + shortDate(date)
                : date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
            tip.innerHTML = "";
            var title = document.createElement("strong");
            title.textContent = when;
            var views = document.createElement("span");
            views.innerHTML = '<i class="legend-dot legend-dot--views"></i>';
            views.append(plural(day.views, "view"));
            var visitors = document.createElement("span");
            visitors.innerHTML = '<i class="legend-dot legend-dot--visitors"></i>';
            visitors.append(plural(day.visitors, "visitor"));
            tip.append(title, views, visitors);
            tip.hidden = false;

            var plotWidth = plot.clientWidth;
            var plotHeight = plot.clientHeight;
            var centre = group.offsetLeft + group.offsetWidth / 2;
            var barTop = (Math.max(day.views, day.visitors) / top) * plotHeight;
            var width = tip.offsetWidth;
            var height = tip.offsetHeight;
            var left = centre;
            var bottom = barTop + 10;
            if (bottom + height > plotHeight) {
                // No room above a tall bar: sit beside it instead.
                bottom = plotHeight - height;
                var gap = group.offsetWidth / 2 + 10 + width / 2;
                left = centre > plotWidth / 2 ? centre - gap : centre + gap;
            }
            left = Math.min(plotWidth - width / 2, Math.max(width / 2, left));
            tip.style.left = left + "px";
            tip.style.bottom = bottom + "px";
            plot.querySelectorAll(".timeline-day.is-current").forEach(function (other) {
                other.classList.remove("is-current");
            });
            group.classList.add("is-current");
        }

        function hideTip() {
            tip.hidden = true;
            plot.querySelectorAll(".timeline-day.is-current").forEach(function (other) {
                other.classList.remove("is-current");
            });
        }

        visible.forEach(function (day, index) {
            var group = document.createElement("div");
            group.className = "timeline-day";
            group.setAttribute("role", "img");
            group.setAttribute("aria-label",
                (weekly ? "Week of " : "") + shortDate(dayDate(day)) + ": " +
                plural(day.views, "view") + ", " + plural(day.visitors, "visitor"));

            ["views", "visitors"].forEach(function (key) {
                var bar = document.createElement("span");
                bar.className = "timeline-bar timeline-bar--" + key;
                if (day[key] > 0) {
                    bar.style.height = ((day[key] / top) * 100) + "%";
                } else {
                    bar.classList.add("is-empty");
                }
                bar.style.animationDelay = Math.min(index * 12, 280) + "ms";
                group.appendChild(bar);
            });
            group.addEventListener("pointerenter", function () { showTip(group, day); });
            group.addEventListener("click", function (event) {
                event.stopPropagation();
                showTip(group, day);
            });
            plot.appendChild(group);

            var slot = document.createElement("span");
            if ((visible.length - 1 - index) % every === 0) {
                var label = document.createElement("b");
                label.textContent = shortDate(dayDate(day));
                slot.appendChild(label);
            }
            axisX.appendChild(slot);
        });
        plot.appendChild(tip);
        plot.addEventListener("pointerleave", hideTip);
    }

    // Tapping anywhere else puts the chart's label away (phones have no hover).
    document.addEventListener("click", function () {
        var tip = document.querySelector(".timeline-tip");
        if (!tip || tip.hidden) return;
        tip.hidden = true;
        document.querySelectorAll(".timeline-day.is-current").forEach(function (day) {
            day.classList.remove("is-current");
        });
    });

    // The number of dates that fit depends on the chart's width.
    var resizeTimer = 0;
    window.addEventListener("resize", function () {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(function () {
            var overview = document.getElementById("panel-overview");
            if (lastTimeline && !dashboard.hidden && !overview.hidden) renderTimeline(lastTimeline);
        }, 180);
    });

    function renderRanking(id, items) {
        var list = document.getElementById(id);
        clearLoading(list);
        var max = Math.max.apply(null, items.map(function (item) { return item.value; }).concat([1]));
        if (!items.length) {
            list.innerHTML = '<div class="ranking-row"><span class="ranking-row__label">No data yet</span><span class="ranking-row__value">0</span></div>';
            return;
        }

        items.forEach(function (item) {
            var row = document.createElement("div");
            row.className = "ranking-row";

            var main = document.createElement("div");
            main.className = "ranking-row__main";
            var label = document.createElement("span");
            label.className = "ranking-row__label";
            label.textContent = text(item.label);
            var track = document.createElement("div");
            track.className = "ranking-row__track";
            var fill = document.createElement("div");
            fill.className = "ranking-row__fill";
            fill.style.width = ((item.value / max) * 100) + "%";
            track.appendChild(fill);
            main.append(label, track);

            var value = document.createElement("span");
            value.className = "ranking-row__value";
            value.textContent = formatNumber(item.value);
            row.append(main, value);
            list.appendChild(row);
        });
    }

    function renderDevices(items, totalVisitors) {
        var list = document.getElementById("devices-list");
        clearLoading(list);
        var ordered = ["Desktop", "Mobile", "Tablet"];
        ordered.forEach(function (label) {
            var match = items.find(function (item) { return item.label === label; });
            var value = match ? match.value : 0;
            var percentage = totalVisitors ? Math.round((value / totalVisitors) * 100) : 0;
            var item = document.createElement("div");
            item.className = "device-item";
            var name = document.createElement("span");
            name.textContent = label;
            var figure = document.createElement("strong");
            figure.textContent = percentage + "%";
            item.append(name, figure);
            list.appendChild(item);
        });
    }

    function renderVisitors(visitors) {
        var list = document.getElementById("visitors-list");
        var empty = document.getElementById("empty-state");
        clearLoading(list);

        if (!visitors.length) {
            list.hidden = true;
            empty.hidden = false;
            return;
        }

        list.hidden = false;
        empty.hidden = true;
        visitors.forEach(function (visitor) {
            var item = document.createElement("li");
            item.className = "visitor";

            var who = document.createElement("div");
            var place = document.createElement("strong");
            place.className = "visitor__place";
            place.textContent = [visitor.city, visitor.country].filter(Boolean).join(", ") || "Unknown place";
            var meta = document.createElement("span");
            meta.className = "visitor__meta";
            meta.textContent = [visitor.device, visitor.browser,
                visitor.referrer && visitor.referrer !== "Direct" ? "from " + visitor.referrer : "came directly"]
                .filter(Boolean).join(" · ");
            who.append(place, meta);

            var tags = document.createElement("div");
            tags.className = "page-tags";
            if (visitor.resumeDownloaded) {
                var resume = document.createElement("span");
                resume.className = "status-pill status-pill--yes";
                resume.textContent = "Downloaded resume";
                tags.appendChild(resume);
            }
            visitor.pages.slice(0, 4).forEach(function (page) {
                var tag = document.createElement("span");
                tag.className = "page-tag";
                tag.textContent = page;
                tags.appendChild(tag);
            });
            if (visitor.pages.length > 4) {
                var more = document.createElement("span");
                more.className = "page-tag";
                more.textContent = "+" + (visitor.pages.length - 4) + " more";
                tags.appendChild(more);
            }

            var when = document.createElement("span");
            when.className = "visitor__when";
            when.textContent = formatRelativeTime(visitor.lastSeen);
            when.title = "Anonymous ID " + text(visitor.visitorId);

            item.append(who, when, tags);
            list.appendChild(item);
        });
    }

    // The three shortcuts on the Overview tab: the top page, source and country.
    function renderHighlight(id, items, unit, fallback) {
        var top = (items || [])[0];
        document.getElementById(id).textContent = top ? text(top.label) : "Nothing yet";
        document.getElementById(id + "-note").textContent = top
            ? formatNumber(top.value) + " " + unit + (top.value === 1 ? "" : "s") + " · see all"
            : fallback;
    }

    function render(data) {
        renderMetrics(data.metrics);
        renderTimeline(data.timeline);
        renderRanking("pages-list", data.topPages);
        renderRanking("referrers-list", data.referrers);
        renderRanking("countries-list", data.countries);
        renderDevices(data.devices, data.metrics.pageViews);
        renderVisitors(data.recentVisitors);
        renderHighlight("highlight-page", data.topPages, "view", "See all pages");
        renderHighlight("highlight-source", data.referrers, "view", "See all sources");
        renderHighlight("highlight-country", data.countries, "view", "See all countries");
        updatedLabel.textContent = "Updated " + new Date(data.generatedAt).toLocaleTimeString(undefined, {
            hour: "numeric",
            minute: "2-digit"
        });
    }

    // --- On your site right now -------------------------------------------
    // Asks the server every few seconds who has the site open at the moment.
    var LIVE_REFRESH_MS = 15000;
    var liveTimer = 0;
    var livePanel = document.getElementById("live-panel");
    var liveCount = document.getElementById("live-count");
    var liveNote = document.getElementById("live-note");
    var liveList = document.getElementById("live-list");

    function formatDuration(seconds) {
        var total = Math.max(0, Math.round(Number(seconds) || 0));
        if (total < 60) return "under a minute";
        var minutes = Math.floor(total / 60);
        if (minutes < 60) return minutes + " min";
        var hours = Math.floor(minutes / 60);
        var rest = minutes % 60;
        return hours + " h" + (rest ? " " + rest + " min" : "");
    }

    function renderLive(data) {
        var people = (data && data.visitors) || [];
        livePanel.classList.toggle("is-active", people.length > 0);
        livePanel.classList.remove("is-unknown");
        liveList.innerHTML = "";
        liveList.hidden = !people.length;
        if (!people.length) {
            liveCount.textContent = "No one is on your site right now";
            liveNote.textContent = "This updates by itself every few seconds.";
            return;
        }
        liveCount.textContent = people.length === 1
            ? "1 person is on your site right now"
            : formatNumber(people.length) + " people are on your site right now";
        liveNote.textContent = "";

        people.forEach(function (person) {
            var item = document.createElement("li");
            item.className = "live-person";

            var where = document.createElement("strong");
            where.textContent = [person.city, person.country].filter(Boolean).join(", ") || "Unknown place";

            var page = document.createElement("span");
            page.className = "live-person__page";
            page.textContent = "Looking at " + text(person.page);

            var time = document.createElement("span");
            time.className = "live-person__time";
            time.textContent = "Here for " + formatDuration(person.activeSeconds);

            var context = document.createElement("span");
            context.className = "live-person__context";
            context.textContent = [person.device, person.browser,
                person.referrer && person.referrer !== "Direct" ? "from " + person.referrer : "came directly"]
                .filter(Boolean).join(" · ");

            item.append(where, page, time, context);
            liveList.appendChild(item);
        });
    }

    async function loadLive() {
        if (dashboard.hidden || document.visibilityState !== "visible") return;
        try {
            var response = await fetch("/api/analytics/live", {
                credentials: "same-origin",
                headers: { Accept: "application/json" }
            });
            if (!response.ok) throw new Error("Live view unavailable");
            renderLive(await response.json());
        } catch (error) {
            // Leave the last known list in place, but stop claiming it is current.
            livePanel.classList.add("is-unknown");
            liveNote.textContent = "Could not check just now. Trying again shortly.";
            if (liveList.hidden) liveCount.textContent = "Live view is not available right now";
        }
    }

    function startLive() {
        loadLive();
        if (liveTimer) return;
        liveTimer = window.setInterval(loadLive, LIVE_REFRESH_MS);
    }

    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") loadLive();
    });

    async function loadData() {
        if (state.loading) return;
        setLoading(true);
        var firstCheck = dashboard.hidden;
        var controller = typeof AbortController === "function" ? new AbortController() : null;
        var timer = window.setTimeout(function () {
            if (controller) controller.abort();
        }, REQUEST_TIMEOUT_MS);
        try {
            var response = await fetch("/api/analytics?days=" + state.days, {
                credentials: "same-origin",
                headers: { Accept: "application/json" },
                signal: controller ? controller.signal : undefined
            });
            var data = await response.json().catch(function () { return {}; });
            if (response.status === 401) {
                showLogin();
                return;
            }
            if (data.code === "NOT_CONFIGURED") {
                showSetup();
                return;
            }
            if (!response.ok) throw new Error(data.error || "Analytics could not be loaded.");
            showDashboard();
            render(data);
            startLive();
        } catch (error) {
            var noAnswer = error && (error.name === "AbortError" || error.name === "TypeError");
            if (firstCheck && noAnswer) {
                showUnreachable();
                return;
            }
            showDashboard();
            errorMessage.textContent = error.name === "AbortError"
                ? "The site took too long to answer. Try again in a moment."
                : (error.message || "Analytics could not be loaded.");
            errorBanner.hidden = false;
            updatedLabel.textContent = "Last refresh failed";
        } finally {
            window.clearTimeout(timer);
            setLoading(false);
        }
    }

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        var button = loginForm.querySelector("button");
        var password = document.getElementById("dashboard-password").value;
        loginMessage.textContent = "";
        button.disabled = true;
        button.textContent = "Opening…";
        try {
            var response = await fetch("/api/analytics/auth", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ password: password })
            });
            var result = await response.json().catch(function () { return {}; });
            if (response.status === 503) {
                showSetup();
                return;
            }
            if (!response.ok) throw new Error(result.error || "Could not sign in.");
            loginForm.reset();
            await loadData();
        } catch (error) {
            loginMessage.textContent = error.message || "Could not sign in.";
        } finally {
            button.disabled = false;
            button.textContent = "Open dashboard";
        }
    });

    // --- Tabs ---------------------------------------------------------------
    // One section is shown at a time. The address remembers which
    // (…/analytics#pages), so reloading stays on the same tab.
    var tabs = Array.prototype.slice.call(document.querySelectorAll(".tab"));

    function showTab(name, moveFocus) {
        if (!tabs.some(function (tab) { return tab.getAttribute("data-tab") === name; })) name = "overview";
        tabs.forEach(function (tab) {
            var current = tab.getAttribute("data-tab") === name;
            tab.classList.toggle("is-current", current);
            tab.setAttribute("aria-selected", current ? "true" : "false");
            tab.tabIndex = current ? 0 : -1;
            if (current && moveFocus) tab.focus();
        });
        document.querySelectorAll(".tab-panel").forEach(function (panel) {
            panel.hidden = panel.getAttribute("data-panel") !== name;
        });
        try {
            window.history.replaceState(null, "", name === "overview" ? window.location.pathname : "#" + name);
        } catch (_) { /* the address is a nicety */ }
        // The chart counts how many dates fit, which it can only do on screen.
        if (name === "overview" && lastTimeline) renderTimeline(lastTimeline);
    }

    tabs.forEach(function (tab, index) {
        tab.addEventListener("click", function () { showTab(tab.getAttribute("data-tab")); });
        tab.addEventListener("keydown", function (event) {
            var step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
            if (!step) return;
            event.preventDefault();
            var next = tabs[(index + step + tabs.length) % tabs.length];
            showTab(next.getAttribute("data-tab"), true);
        });
    });
    document.querySelectorAll("[data-go-tab]").forEach(function (button) {
        button.addEventListener("click", function () {
            showTab(button.getAttribute("data-go-tab"));
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    });
    showTab(window.location.hash.replace("#", "") || "overview");

    rangeSelect.addEventListener("change", function () {
        state.days = Number(rangeSelect.value) || 30;
        loadData();
    });
    document.getElementById("refresh-button").addEventListener("click", loadData);
    document.getElementById("reach-retry-button").addEventListener("click", function () {
        reachNote.hidden = true;
        authDescription.textContent = "Checking your dashboard access…";
        loadData();
    });
    document.getElementById("retry-button").addEventListener("click", loadData);
    document.getElementById("logout-button").addEventListener("click", async function () {
        await fetch("/api/analytics/logout", {
            method: "POST",
            credentials: "same-origin"
        }).catch(function () {});
        showLogin("You’ve been logged out. Enter your password to return.");
    });

    loadData();
})();
