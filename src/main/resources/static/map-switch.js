"use strict";

// Lets the player switch between the classic map (Google 3D or Leaflet) and the Cyber city.
// It exposes the same interface as HiddenGemGlobe, so app.js does not need to know about modes.
window.HiddenGemSwitch = (() => {
    const css = document.createElement("style");
    css.textContent = `
        .map-switch { position: absolute; top: .8rem; left: 50%; transform: translateX(-50%); z-index: 1100;
            display: flex; gap: .2rem; padding: .25rem; border: 1px solid var(--line); border-radius: 999px;
            background: rgba(255, 253, 248, .94); box-shadow: 0 4px 18px rgba(30, 43, 51, .15); }
        .map-switch button { min-height: 34px; padding: .3rem .9rem; border-color: transparent; border-radius: 999px;
            background: transparent; color: var(--ink); font-weight: 600; }
        .map-switch button[aria-pressed="true"] { background: var(--ink); color: var(--panel); }
        @media (max-width: 800px) {
            .map-switch { top: .6rem; left: auto; right: .6rem; transform: none; }
            .map-panel:has(.map-mode-note) .map-switch { top: 2.6rem; }
        }
    `;
    document.head.append(css);

    async function create(gems) {
        const classic = await HiddenGemGlobe.create(gems);
        const panel = document.querySelector(".map-panel");
        const classicHost = document.getElementById("map");
        const statusBox = document.getElementById("map-status");
        const say = (message) => { statusBox.textContent = message; statusBox.hidden = !message; };

        const host = document.createElement("div");
        host.className = "cyber-host";
        host.hidden = true;
        panel.append(host);

        const entries = [];
        let player = null, route = null, clickFn = null;
        let cyber = null, cyberLoading = null, mode = "classic";

        const bar = document.createElement("div");
        bar.className = "map-switch";
        bar.setAttribute("role", "group");
        bar.setAttribute("aria-label", "Map style");
        const buttons = {};
        [["classic", "Map"], ["cyber", "Cyber Hunt"]].forEach(([key, label]) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = label;
            button.setAttribute("aria-pressed", String(key === mode));
            button.addEventListener("click", () => setMode(key));
            buttons[key] = button;
            bar.append(button);
        });
        panel.append(bar);

        function ensureCyber() {
            if (cyber) return Promise.resolve();
            if (!cyberLoading) {
                say("Loading Cyber Hunt…");
                cyberLoading = HiddenGemCyber.create(host).then((instance) => {
                    cyber = instance;
                    cyber.onClick((e) => { if (mode === "cyber" && clickFn) clickFn(e); });
                    entries.forEach((entry) => {
                        entry.cyber = cyber.addGem(entry.gem, entry.onClick);
                        entry.cyber.setCollected(entry.done, entry.friend);
                    });
                    if (player) cyber.setPlayer(player.lat, player.lng);
                    if (route) cyber.setRoute(route);
                    say("");
                }).catch((error) => {
                    cyberLoading = null;
                    say("");
                    throw error;
                });
            }
            return cyberLoading;
        }

        async function setMode(next) {
            if (next === mode) return;
            if (next === "cyber") {
                buttons.cyber.disabled = true;
                try {
                    await ensureCyber();
                } catch (error) {
                    console.error(error);
                    say("Cyber city needs WebGL and an internet connection.");
                    setTimeout(() => say(""), 5000);
                    return;
                } finally {
                    buttons.cyber.disabled = false;
                }
            }
            classic.dismissPopup();
            if (cyber) cyber.dismissPopup();
            mode = next;
            classicHost.style.visibility = next === "cyber" ? "hidden" : "";
            host.hidden = next !== "cyber";

            panel.classList.toggle("hunt-mode", next === "cyber");

            if (next === "cyber")
                cyber.activate();
            else if (cyber)
                cyber.deactivate();

            Object.entries(buttons).forEach(([key, button]) =>
                button.setAttribute("aria-pressed", String(key === mode))
            );

            window.dispatchEvent(
                new CustomEvent("map-mode-changed", {detail: mode})
            );
        }

        const current = () => (mode === "cyber" ? cyber : classic);

        return {
            isCyber: () => mode === "cyber",
            resetVirtual: () => cyber?.resetVirtual(),

            addGem(g, onClick) {
                const entry = { gem: g, onClick, done: false, friend: false, classic: classic.addGem(g, onClick), cyber: null };
                if (cyber) entry.cyber = cyber.addGem(g, onClick);
                entries.push(entry);
                return {
                    setCollected(done, friend) {
                        entry.done = done;
                        entry.friend = friend;
                        entry.classic.setCollected(done, friend);
                        if (entry.cyber) entry.cyber.setCollected(done, friend);
                    }
                };
            },
            flyTo: (position, zoom) => current().flyTo(position, zoom),
            setPlayer(lat, lng) {
                player = { lat, lng };
                classic.setPlayer(lat, lng);
                if (cyber) cyber.setPlayer(lat, lng);
            },
            setRoute(coordinates) {
                route = coordinates;
                classic.setRoute(coordinates);
                if (cyber) cyber.setRoute(coordinates);
            },
            clearRoute() {
                route = null;
                classic.clearRoute();
                if (cyber) cyber.clearRoute();
            },
            dismissPopup: () => current().dismissPopup(),
            showPopup: (g, content) => current().showPopup(g, content),
            getContainer: () => (mode === "cyber" ? host : classic.getContainer()),
            onClick(fn) {
                clickFn = fn;
                classic.onClick((e) => { if (mode === "classic" && clickFn) clickFn(e); });
            }
        };
    }

    return { create };
})();