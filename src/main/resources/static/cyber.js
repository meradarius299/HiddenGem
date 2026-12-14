"use strict";
window.HiddenGemCyber = (() => {
    const WALK = 5.5, RUN = 10, REVEAL = 65, COLLECT = 9, RADAR = 220;
    const MOVE = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"]);
    const QUALITY = Object.freeze({
        maxPixelRatio: 1.6, lowPixelRatio: 1.15, minCores: 6, minMemoryGB: 6,
        bloomResolution: .53, shadowSize: 1024, shadowExtent: 52, shadowUpdate: .13,
        slowFps: 28, slowFor: 3.5, warmup: 5,
        desktop: { extra: true, trail: 18, motes: 122, steam: 72, sparkles: 21, beamRange: 168, viewRange: 152 },
        light: { extra: false, trail: 0, motes: 0, steam: 0, sparkles: 0, beamRange: 125, viewRange: 119 }
    });
    const THEME = Object.freeze({
        fog: 0x4d466c, fogDensity: .0094, ground: 0x33334d,
        zenith: 0x101329, skyMiddle: 0x363460, sunset: 0xde6b68, moon: 0xc3cdf7,
        ambientSky: 0x98a9e3, ambientGround: 0x63567d, ambientIntensity: 1.32,
        keyColor: 0xd8bcdf, keyIntensity: 1.70, rimColor: 0x86b2f6, rimIntensity: 1.07,
        exposure: 1.03, bloomStrength: .40, bloomRadius: .22, bloomThreshold: .70,
        vignette: .29, saturation: 1.08, neonGain: 1.95,
        cyan: 0x58f1e7, pink: 0xff5eb5, gold: 0xffbb68, archived: 0x76cebe, rain: 0x99aef3,
        suit: 0x267d91, gemEmission: 2.10, gemLight: 29, beamHeight: 24,
        walkFov: 54, runFov: 58, followDamping: 7.6, orbitDamping: 14
    });
    const GLOW_LAYER = 1;
    async function create(host) {
        const [THREE, Visuals, {mergeGeometries}] = await Promise.all([
            import("three"), import("./cyber-visuals.js"), import("three/addons/utils/BufferGeometryUtils.js")
        ]);
        const World = window.HiddenGemCyberWorld;
        const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
        let reduced = motionPreference.matches;
        const touch = window.matchMedia("(any-pointer: coarse)").matches || navigator.maxTouchPoints > 0;
        const lowEnd = touch || (navigator.hardwareConcurrency || 8) < QUALITY.minCores ||
            (navigator.deviceMemory || 8) < QUALITY.minMemoryGB;
        const renderer = new THREE.WebGLRenderer({ antialias: !lowEnd, powerPreference: lowEnd ? "default" : "high-performance" });
        const high = !lowEnd && renderer.capabilities.isWebGL2 && renderer.extensions.has("EXT_color_buffer_float");
        let extra = high && !reduced;
        const quality = {
            ...(high ? QUALITY.desktop : QUALITY.light),
            extra,
            shadows: extra,
            pixelRatio: Math.min(window.devicePixelRatio || 1, high ? QUALITY.maxPixelRatio : QUALITY.lowPixelRatio),
            bloomResolution: QUALITY.bloomResolution
        };
        renderer.setPixelRatio(quality.pixelRatio);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = THEME.exposure;
        renderer.shadowMap.enabled = quality.shadows;
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        const canvas = renderer.domElement;
        canvas.setAttribute("aria-label","Cyber Hunt 3D city");
        host.append(canvas);
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(THEME.fog);
        scene.fog = new THREE.FogExp2(THEME.fog,THEME.fogDensity);
        const camera = new THREE.PerspectiveCamera(THEME.walkFov,1,.25,610);
        const ambient = new THREE.HemisphereLight(THEME.ambientSky,THEME.ambientGround,THEME.ambientIntensity);
        scene.add(ambient);
        const sun = new THREE.DirectionalLight(THEME.keyColor,THEME.keyIntensity);
        sun.position.set(-65,95,65);
        scene.add(sun,sun.target);
        sun.castShadow = quality.shadows;
        sun.shadow.mapSize.setScalar(QUALITY.shadowSize);
        const extent=QUALITY.shadowExtent;
        Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:1,far:240});
        sun.shadow.camera.updateProjectionMatrix();
        sun.shadow.bias=-.0002;
        sun.shadow.normalBias=.18;
        const rim = new THREE.DirectionalLight(THEME.rimColor,THEME.rimIntensity);
        rim.position.set(45,28,-95);
        scene.add(rim);
        const sky=Visuals.createSky(THREE,THEME);
        scene.add(sky);
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200,1200),new THREE.MeshToonMaterial({color:THEME.ground}));
        ground.rotation.x=-Math.PI/2;
        ground.position.y=-.12;
        ground.receiveShadow=quality.shadows;
        scene.add(ground);
        const tileLayer = new THREE.Group(), gemLayer = new THREE.Group(), beaconLayer = new THREE.Group();
        scene.add(tileLayer,gemLayer,beaconLayer);
        const mats = World.createMaterials(THREE,THEME,quality,mergeGeometries);
        const entries = [];
        let district = null;
        const renderedChunks = new Map();
        const lifetime = new AbortController();
        const signalOptions = {signal:lifetime.signal};
        let assetLibrary=null, pendingLibrary=null, assetRevision=0, atmosphere=null, post=null;
        let disposed=false, shadowTime=-Infinity, shadowDirty=true, slowFor=0, pace=1/60;
        const shadowAnchor=new THREE.Vector3(Infinity,0,Infinity);
        import("./cyber-assets.js").then(async ({createAssetLibrary})=>{
            if (disposed) return;
            pendingLibrary=createAssetLibrary(THREE);
            await pendingLibrary.preload();
            if (!disposed && pendingLibrary.count) {
                assetLibrary=pendingLibrary;
                assetRevision++;
            }
        }).catch(error=>console.warn("Cyber Hunt: using procedural assets",error));
        if (extra) {
            import("./cyber-effects.js").then(({createAtmosphere})=>{
                if (disposed || !extra) return;
                atmosphere=createAtmosphere(THREE,scene,reduced,quality,THEME);
                atmosphere.setVisible(active && !reduced);
                resize();
            }).catch(error=>console.warn("Cyber Hunt: atmosphere unavailable",error));
            import("./cyber-post.js").then(({createPost})=>{
                if (disposed || !extra) return;
                post=createPost(THREE,renderer,scene,camera,quality,THEME,GLOW_LAYER);
                resize();
            }).catch(error=>console.warn("Cyber Hunt: using direct rendering",error));
        }
        let lastStream = -Infinity, overview = false;
        const keys = new Set(), touches = new Map();
        let origin = null, active = false;
        let raf = 0, last = 0, time = 0, yaw = 0, zoom = 6.3, nearest = null, ready = false;
        let pitch = .16, cameraDistance = 12.5, cameraYaw = 0, cameraPitch = pitch;
        let target = null, drag = null, hudTick = 0, noticeUntil = 0, facing = 0;

        const pos = new THREE.Vector3(), follow = new THREE.Vector3();
        const storageKey = "hiddenGems.cyber.v1." + (window.CURRENT_USER || "guest") + (window.IS_DEMO ? ".demo" : ".live");
        let collected;
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey));
            collected = new Set(Array.isArray(saved) ? saved.map(String) : []);
        }
        catch {
            collected = new Set();
        }
        const found = e => collected.has(String(e.gem.id));
        const save = () => { try {
            localStorage.setItem(storageKey, JSON.stringify([...collected]));
        }
        catch { } };
        const node = (tag, cls, text) => { const e = document.createElement(tag); if (cls)
            e.className = cls; if (text)
            e.textContent = text; return e; };
        const button = (text, cls, fn) => { const b = node("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; };
        const explorer=Visuals.createExplorer(THREE,scene,THEME,quality,GLOW_LAYER);
        const {root:avatar,body}=explorer;
        avatar.traverse(object=>{
            if (object.userData.cyberGlow) object.layers.enable(GLOW_LAYER);
        });
        const gems=Visuals.createGemVisuals(THREE,scene,THEME,quality,GLOW_LAYER);
        function buildGem(e) {
            if (e.group) {
                e.group.removeFromParent();
                e.visual.marker.removeFromParent();
            }
            e.group = null;
            e.reachable = false;
            const [x,z] = World.gemPosition(e.gem.id);
            e.original = [x,z];
            if (!Number.isFinite(x) || !Number.isFinite(z) || !inDistrict(x,z,2)) return;
            e.group=new THREE.Group();
            e.group.position.set(x,World.heightAt(x,z),z);
            e.visual=gems.build(e.group,found(e));
            e.group.visible=false;
            gemLayer.add(e.group);
            beaconLayer.add(e.visual.marker);
        }
        const hud = node("div", "hunt-hud"), brand = node("div", "hunt-panel hunt-brand");
        const kicker = node("div", "hunt-kicker", "Twilight Promenade");
        brand.append(kicker, node("div", "hunt-title", "Cyber Hunt"));
        const count = node("div", "hunt-count");
        count.setAttribute("aria-live","polite");
        brand.append(count);
        const objective = node("div", "hunt-panel hunt-objective");
        const mission = node("div", "hunt-kicker", "SIGNAL SCANNER"), signal = node("div", "hunt-signal", "Scanning…"), meter = node("div", "hunt-meter"), fill = node("span");
        meter.append(fill);
        const hint = node("div", "hunt-small", "Explore the streets to reveal a gem.");
        const discoverLabel=touch ? "Discover gem" : "Discover gem [E]";
        const archiveLabel=touch ? "Read story" : "Read story [E]";
        const collectBtn = button(discoverLabel,"hunt-action",()=>discover(nearest));
        collectBtn.disabled = true;
        objective.append(mission, signal, meter, hint, collectBtn);
        const mapPanel = node("div", "hunt-panel hunt-minimap"), mapCanvas = node("canvas", "hunt-radar");
        mapCanvas.width = mapCanvas.height = 220;
        mapCanvas.setAttribute("aria-label","North-up city navigation radar");
        const radarLabel = node("div", "hunt-small", "N ↑ · 110 m radius");
        const radarToggle = button("City map", "hunt-action", () => {
            overview = !overview;
            radarToggle.textContent = overview ? "Local radar" : "City map";
            radarLabel.textContent = overview ? "N ↑ · 600 m city" : "N ↑ · 110 m radius";
            drawRadar();
        });
        mapPanel.append(node("div", "hunt-kicker", "CITY RADAR"), mapCanvas, radarLabel, radarToggle);
        mapPanel.style.pointerEvents = "auto";
        const guide = node("div", "hunt-panel hunt-guide", "WASD · Shift sprint · drag orbit · scroll zoom · E discover");
        const status = node("div", "hunt-status", "Loading district…");
        status.setAttribute("role", "status");
        const pad = node("div", "hunt-pad");
        for (const [label, code, cls] of [["↑", "KeyW", "up"], ["←", "KeyA", "left"], ["↓", "KeyS", "down"], ["→", "KeyD", "right"]]) {
            const b = button(label, cls, () => { });
            b.setAttribute("aria-label", `Walk ${label}`);
            b.addEventListener("pointerdown", e => { e.preventDefault(); b.setPointerCapture(e.pointerId); touches.set(e.pointerId, code); });
            const release = e => touches.delete(e.pointerId);
            b.addEventListener("pointerup", release);
            b.addEventListener("pointercancel", release);
            b.addEventListener("lostpointercapture", release);
            pad.append(b);
        }
        const dialog = node("dialog", "hunt-dialog");
        document.body.append(dialog);
        dialog.addEventListener("close", () => { keys.clear(); touches.clear(); });
        hud.append(brand,objective,mapPanel,guide,status,pad);
        host.append(hud);
        function say(msg, seconds = 0) { status.textContent = msg; status.hidden = !msg; noticeUntil = seconds ? performance.now() + seconds * 1000 : 0; }
        function refreshCount() { count.textContent = `${entries.filter(found).length} / ${entries.length} virtual gems`; }
        function discover(e) {
            if (!active || !ready || !e || !e.group?.visible || dialog.open || Math.hypot(e.group.position.x - pos.x, e.group.position.z - pos.z) > COLLECT)
                return;
            keys.clear();
            touches.clear();
            dialog.replaceChildren(node("div", "hunt-kicker", found(e) ? "VIRTUAL ARCHIVE" : "SIGNAL ACQUIRED"), node("h2", "", e.gem.name), node("p", "", e.gem.story || "No story has been added yet."));
            const close = button("Close", "hunt-action", () => dialog.close());
            const feedback = node("p", "hunt-small");
            const finish = () => { if (found(e))
                return; collected.add(String(e.gem.id)); save(); refreshCount(); dialog.replaceChildren(node("div", "hunt-kicker", "VIRTUAL GEM COLLECTED"), node("h2", "", e.gem.name), node("p", "", "Added to your virtual collection. Real-world keys and rewards are unchanged."), close); say("Virtual gem collected!", 3);
                if (!reduced) {
                    const timing={duration:560,easing:"cubic-bezier(.16,1,.3,1)"};
                    count.animate([{transform:"scale(1.13)",color:"#fff3c9"},{transform:"scale(1)"}],timing);
                    dialog.animate([{transform:"translateY(7px)",boxShadow:"0 0 42px #fbb96766"},{transform:"translateY(0)"}],timing);
                }
            };
            if (!found(e)) {
                if (e.gem.quiz) {
                    dialog.append(node("h3", "", e.gem.quiz.question));
                    e.gem.quiz.options.forEach((opt, i) => dialog.append(button(opt, "hunt-action", () => { if (i === e.gem.quiz.answer)
                        finish();
                    else
                        feedback.textContent = "Not quite — try again."; })));
                }
                else
                    dialog.append(button("Collect virtual gem", "hunt-action", finish));
            }
            dialog.append(feedback, close);
            dialog.showModal();
        }

        function inDistrict(x, z, r = 0) { const b = World.BOUNDS; return x >= b.minX + r && x <= b.maxX - r && z >= b.minZ + r && z <= b.maxZ - r; }
        function blocked(x, z, r = .55) {
            if (!inDistrict(x, z, r))
                return true;
            for (const b of (district?.near(x,z,r) || [])) {
                const bb = b.bounds;
                if (x < bb[0] - r || x > bb[2] + r || z < bb[1] - r || z > bb[3] + r)
                    continue;
                if (World.insideOrNear(b.pts, x, z, r))
                    return true;
            }
            return false;
        }
        function clearPoint(x, z, max = 65) {
            if (!blocked(x, z))
                return [x, z];
            for (let d = 2; d <= max; d += 2)
                for (let i = 0; i < 24; i++) {
                    const a = i * Math.PI / 12, nx = x + Math.cos(a) * d, nz = z + Math.sin(a) * d;
                    if (!blocked(nx, nz))
                        return [nx, nz];
                }
            return null;
        }
        function refreshPlacement() {
            const p = clearPoint(pos.x, pos.z, 100);
            if (p) {
                pos.x = p[0];
                pos.z = p[1];
                pos.y = World.heightAt(pos.x,pos.z);
            }
            else {
                ready = false;
                return;
            }
            for (const e of entries) {
                if (!e.group)
                    continue;
                const q = clearPoint(...e.original, 65);
                e.reachable = !!q;
                if (q)
                    e.group.position.set(q[0], World.heightAt(q[0],q[1]), q[1]);
            }
        }
        function chunkDistance(c,x,z) {
            const b=c.bounds;
            return Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-z,0,z-b[3]));
        }
        function releaseChunk(group) {
            tileLayer.remove(group);
            group.traverse(o=>{
                if(!o.userData?.cyberAssetShared) o.geometry?.dispose();
                if(o.isInstancedMesh)o.dispose?.();
            });
        }
        function loadChunk(c,refresh=false) {
            const previous=renderedChunks.get(c.id);
            if(previous&&!refresh) return;
            let group;
            try {
                group=World.buildDistrict(THREE,c.data,mats,assetLibrary);
            } catch(error) {
                console.warn('Cyber Hunt: chunk asset fallback',error);
                if(previous){previous.userData.assetRevision=assetRevision;return;}
                group=World.buildDistrict(THREE,c.data,mats);
            }
            group.userData.assetRevision=assetRevision;
            group.position.set(c.dx,0,c.dz);
            if(previous){group.visible=previous.visible;releaseChunk(previous);}
            group.traverse(object=>{
                if (object.userData.cyberGlow || object.material?.userData?.cyberGlow) object.layers.enable(GLOW_LAYER);
            });
            tileLayer.add(group);
            shadowDirty=true;
            renderedChunks.set(c.id,group);
        }
        function streamChunks(now,force=false) {
            if(!district || (!force && now-lastStream<300)) return;
            lastStream=now;
            const sorted=[...district.chunks].sort((a,b)=>chunkDistance(a,pos.x,pos.z)-chunkDistance(b,pos.x,pos.z));
            const current=World.zoneAt(district,pos.x,pos.z);
            loadChunk(current);
            if(!force) {
                const next=sorted.find(c=>chunkDistance(c,pos.x,pos.z)<quality.viewRange-12&&!renderedChunks.has(c.id));
                if(next) loadChunk(next);
                else {
                    const stale=sorted.find(c=>chunkDistance(c,pos.x,pos.z)<quality.viewRange && renderedChunks.has(c.id) && renderedChunks.get(c.id).userData.assetRevision!==assetRevision);
                    if(stale) loadChunk(stale,true);
                }
            }
            for(const c of district.chunks) {
                const g=renderedChunks.get(c.id);
                if(!g) continue;
                const d=chunkDistance(c,pos.x,pos.z);
                const visible=d<quality.viewRange;
                shadowDirty ||= g.visible!==visible;
                g.visible=visible;
                if(d>290) {
                    releaseChunk(g);
                    renderedChunks.delete(c.id);
                }
            }
            if (kicker.textContent!==current.label) kicker.textContent=current.label;
        }
        function spawn() {
            district=World.createCity();
            origin=true;
            target=entries.find(e=>!found(e))||entries[0]||null;
            pos.set(0,0,0); follow.copy(pos);
            facing=Math.PI;body.rotation.y=facing;
            entries.forEach(buildGem);refreshPlacement();
            streamChunks(performance.now(),true);
            ready=!blocked(pos.x,pos.z);
            say(ready?"":"City spawn blocked");
        }
        function travelTo(e) {
            if(!origin) spawn();
            target=e;
            if(!e?.group) return;
            if(dialog.open) dialog.close();
            const p=e.group.position;
            const zone=World.zoneAt(district,p.x,p.z);

            const safe=clearPoint(zone.dx,zone.dz,30);
            if(!safe) return;
            keys.clear();touches.clear();nearest=null;
            pos.set(safe[0],World.heightAt(...safe),safe[1]);
            follow.copy(pos);facing=Math.PI;body.rotation.y=facing;yaw=cameraYaw=0;cameraDistance=12.5;
            cameraPitch=pitch;
            streamChunks(performance.now(),true);
            say(zone.label,2);
        }
        const down = code => keys.has(code) || [...touches.values()].includes(code);
        function typing() { const a = document.activeElement; return !!document.querySelector("dialog[open]") || /^(INPUT|TEXTAREA|SELECT)$/.test(a?.tagName) || a?.isContentEditable; }
        function onKeyDown(e) { if (typing() || e.ctrlKey || e.altKey || e.metaKey)
            return; if (e.code === "KeyE") {
            e.preventDefault();
            if (!e.repeat)
                discover(nearest);
            return;
        } if (MOVE.has(e.code)) {
            keys.add(e.code);
            e.preventDefault();
        } }
        const onKeyUp = e => keys.delete(e.code), onBlur = () => { keys.clear(); touches.clear(); };
        function walk(dt) {
            if (!ready || typing())
                return false;
            let f = Number(down("KeyW") || down("ArrowUp")) - Number(down("KeyS") || down("ArrowDown"));
            let s = Number(down("KeyD") || down("ArrowRight")) - Number(down("KeyA") || down("ArrowLeft"));
            if (!f && !s)
                return false;
            const l = Math.hypot(f, s);
            f /= l;
            s /= l;
            const speed = down("ShiftLeft") || down("ShiftRight") ? RUN : WALK;
            const dx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * speed * dt, dz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * speed * dt;
            const x = pos.x, z = pos.z;
            const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .35));
            for (let i = 0; i < steps; i++) {
                const nx = pos.x + dx / steps, nz = pos.z + dz / steps;
                if (!blocked(nx, pos.z))
                    pos.x = nx;
                if (!blocked(pos.x, nz))
                    pos.z = nz;
            }
            if (Math.hypot(pos.x - x, pos.z - z) < .001)
                return false;
            facing = Math.atan2(pos.x - x, pos.z - z);
            return true;
        }
        canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); },signalOptions);
        canvas.addEventListener("pointermove", e => { if (!drag || drag.id !== e.pointerId)
            return; yaw -= (e.clientX - drag.x) * .006; pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * .004, .10, 1.15); drag.x = e.clientX; drag.y = e.clientY; },signalOptions);
        const stopDrag = () => drag = null;
        canvas.addEventListener("pointerup",stopDrag,signalOptions);
        canvas.addEventListener("pointercancel",stopDrag,signalOptions);
        canvas.addEventListener("lostpointercapture",stopDrag,signalOptions);
        canvas.addEventListener("wheel", e => { e.preventDefault(); zoom = THREE.MathUtils.clamp(zoom * Math.exp(e.deltaY * .001), 5.5, 65); }, { passive:false, signal:lifetime.signal });
        function resize() {
            const w=host.clientWidth,h=host.clientHeight;
            if (!w || !h) return;
            renderer.setSize(w,h,false);
            camera.aspect=w/h;
            camera.updateProjectionMatrix();
            post?.resize(w,h);
            atmosphere?.resize(h);
        }
        const observer=new ResizeObserver(resize);
        observer.observe(host);
        function ping(ctx,x,z,phase) {
            if (reduced) return;
            const pulse=(time*.69+phase)%1;
            ctx.save();
            ctx.globalAlpha=(1-pulse)*.72;
            ctx.lineWidth=1.2;
            ctx.strokeStyle="#ffba6f";
            ctx.beginPath();
            ctx.arc(x,z,5+pulse*10,0,Math.PI*2);
            ctx.stroke();
            ctx.restore();
        }
        function drawRadar() {
            const c = mapCanvas.getContext("2d"), n = 220;
            const scale=overview? .34:1;
            const cx=overview?0:pos.x,cz=overview?-44:pos.z;
            const x=v=>110+(v-cx)*scale,z=v=>110+(v-cz)*scale;
            c.clearRect(0, 0, n, n);
            const backdrop=c.createRadialGradient(110,110,12,110,110,151);
            backdrop.addColorStop(0,"#192640");
            backdrop.addColorStop(1,"#0b1021");
            c.fillStyle=backdrop;
            c.fillRect(0,0,n,n);
            c.lineWidth = 1;
            c.strokeStyle = "#293a58";
            for (let i = 0; i < n; i += 22) {
                c.beginPath();
                c.moveTo(i, 0);
                c.lineTo(i, n);
                c.moveTo(0, i);
                c.lineTo(n, i);
                c.stroke();
            }
            if (district) {
                c.fillStyle = "#4b4168";
                c.fillRect(x(-12.8), z(-111), 25.6*scale, 39*scale);
                if(overview) for(const q of district.chunks){const b=q.bounds;c.strokeStyle="#64547d";c.strokeRect(x(b[0]),z(b[1]),200*scale,200*scale);}
                for (const b of district.buildings) {
                    if (!overview && (b.bounds[2] < pos.x - 110 || b.bounds[0] > pos.x + 110 || b.bounds[3] < pos.z - 110 || b.bounds[1] > pos.z + 110))
                        continue;
                    c.fillStyle = "#36455e";
                    c.beginPath();
                    b.pts.forEach(([a, d], i) => i ? c.lineTo(x(a), z(d)) : c.moveTo(x(a), z(d)));
                    c.closePath();
                    c.fill();
                }
                for (const r of district.roads) {
                    c.strokeStyle = "#687d9c";
                    c.lineWidth = Math.max(.65, r.style.width * .65*scale);
                    c.beginPath();
                    r.pts.forEach(([a, d], i) => i ? c.lineTo(x(a), z(d)) : c.moveTo(x(a), z(d)));
                    c.stroke();
                }
            }
            if(overview&&district) {
                const names={"LANTERN ROW":"LANTERN","SKY GARDENS":"GARDENS","ORCHID LANE":"ORCHID","NIGHT MARKET":"MARKET","TWILIGHT PROMENADE":"PROMENADE","NEON QUARTER":"NEON","PAPER STREET":"PAPER","MOON HARBOR":"HARBOR","VIOLET COURT":"VIOLET"};
                c.font="bold 7px system-ui";c.textAlign="center";c.textBaseline="middle";
                for(const q of district.chunks) {
                    const tx=x(q.dx),tz=z(q.dz+42);
                    c.fillStyle="#172440";c.fillRect(tx-31,tz-5,62,10);
                    c.fillStyle="#dbdcf0";c.fillText(names[q.label]||q.label,tx,tz);
                }
            }
            c.strokeStyle = "#405a7a";
            c.lineWidth = 1;
            for (const r of overview?[]:[45, 90]) {
                c.beginPath();
                c.arc(110, 110, r, 0, Math.PI * 2);
                c.stroke();
            }
            for (const e of entries) {
                if (!e.group || (!e.group.visible && !(overview && found(e)))) continue;
                const p = e.group.position;
                if (!found(e)) ping(c,x(p.x),z(p.z),.14);
                c.fillStyle = found(e) ? "#67d2bf" : "#ffca83";
                c.beginPath();
                c.arc(x(p.x), z(p.z), 4, 0, Math.PI * 2);
                c.fill();
            }
            const goal=entries.filter(e=>e.group&&e.reachable&&!found(e)).sort((a,b)=>Math.hypot(a.group.position.x-pos.x,a.group.position.z-pos.z)-Math.hypot(b.group.position.x-pos.x,b.group.position.z-pos.z));
            const selected=target&&goal.includes(target)?target:goal[0];
            if(selected) {
                const p=selected.group.position,dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz);
                if(d>REVEAL){
                    const r=overview?Math.min(24,d*scale):Math.min(93,d*scale);
                    const ax=x(pos.x)+dx/d*r,az=z(pos.z)+dz/d*r;
                    ping(c,ax,az,.14);
                    c.fillStyle="#ffca83";c.beginPath();c.arc(ax,az,3.8,0,Math.PI*2);c.fill();
                }
            }
            c.save();
            c.translate(x(pos.x), z(pos.z));
            c.rotate(-facing);
            c.fillStyle = "#71f4ec";
            c.shadowColor="#4bc8e3";
            c.shadowBlur=6;
            c.beginPath();
            c.moveTo(0, 7);
            c.lineTo(-5, -5);
            c.lineTo(5, -5);
            c.closePath();
            c.fill();
            c.restore();
        }
        function updateHUD() {
            const candidates = entries.filter(e => e.group && e.reachable && !found(e));
            const preferred = target && candidates.includes(target) ? [target] : candidates;
            const dist = e => Math.hypot(e.group.position.x - pos.x, e.group.position.z - pos.z);
            const goal = preferred.reduce((a, e) => !a || dist(e) < dist(a) ? e : a, null);
            nearest = entries.filter(e => e.group?.visible && dist(e) <= COLLECT).sort((a, b) => Number(found(a)) - Number(found(b)) || dist(a) - dist(b))[0] || null;
            const d = goal ? dist(goal) : Infinity;
            const strength = Math.max(0, Math.min(100, Math.round((1 - d / RADAR) * 100)));
            signal.textContent = !ready ? "District loading" : nearest ? found(nearest) ? "Gem archived" : "Signal acquired" : !goal ? "No uncollected signal" : d > RADAR ? `Distant signal · ${Math.round(d)} m` : `${strength}% signal · ${Math.round(d)} m`;
            fill.style.width = `${ready ? strength : 0}%`;
            hint.textContent = nearest ? (touch ? "Tap below to read the story." : "Press E to read the story.") : !goal ? "All virtual gems discovered. Explore the city!" : d > RADAR ? `Head toward ${World.zoneAt(district,goal.group.position.x,goal.group.position.z).label.toLowerCase()}. Follow the gold radar dot.` : "Follow the gold radar dot. Gems appear within 65 m.";
            collectBtn.disabled = !ready || !nearest;
            collectBtn.textContent = nearest && found(nearest) ? archiveLabel : discoverLabel;
            drawRadar();
        }
        function frame(now) {
            if (!active)
                return;
            raf = requestAnimationFrame(frame);
            const elapsed=(now-last)/1000 || 0;
            const dt=Math.min(.05,elapsed);
            last=now;
            time+=dt;
            if (extra && !document.hidden && time>QUALITY.warmup) {
                const sample=Math.min(elapsed,.12);
                pace+=(sample-pace)*.06;
                slowFor=pace>1/QUALITY.slowFps ? slowFor+sample : Math.max(0,slowFor-sample*2);
                if (slowFor>QUALITY.slowFor) useLightEffects();
            }
            if (noticeUntil && now >= noticeUntil) {
                noticeUntil = 0;
                say("");
            }
            const moving = walk(dt);
            const current=World.zoneAt(district,pos.x,pos.z);
            if(!renderedChunks.has(current.id)) streamChunks(now,true);
            else streamChunks(now);
            pos.y = World.heightAt(pos.x,pos.z);
            avatar.position.copy(pos);

            const slope = Math.abs(World.heightAt(pos.x+.7,pos.z)-World.heightAt(pos.x-.7,pos.z)) + Math.abs(World.heightAt(pos.x,pos.z+.7)-World.heightAt(pos.x,pos.z-.7));
            const a = Math.atan2(Math.sin(facing - body.rotation.y), Math.cos(facing - body.rotation.y));
            body.rotation.y += a * (reduced ? 1 : 1-Math.exp(-dt*14));
            const running=moving && (down("ShiftLeft") || down("ShiftRight"));
            explorer.update(dt,pos,moving,running,slope,reduced,extra);
            follow.lerp(pos,reduced ? 1 : 1-Math.exp(-dt*THEME.followDamping));
            if (renderer.shadowMap.enabled && (shadowDirty || shadowTime+QUALITY.shadowUpdate<time && (
                moving || shadowAnchor.distanceToSquared(follow)>1))) {
                const step=2*QUALITY.shadowExtent/QUALITY.shadowSize;
                const x=Math.round(follow.x/step)*step,z=Math.round(follow.z/step)*step;
                shadowAnchor.copy(follow);
                sun.position.set(x-65,95,z+65);
                sun.target.position.set(x,0,z);
                renderer.shadowMap.needsUpdate=true;
                shadowDirty=false;
                shadowTime=time;
            }
            const fov=THREE.MathUtils.lerp(camera.fov,running && !reduced ? THEME.runFov : THEME.walkFov,
                reduced ? 1 : 1-Math.exp(-dt*5));
            if (Math.abs(fov-camera.fov)>.005) {
                camera.fov=fov;
                camera.updateProjectionMatrix();
            }
            const orbitEase=reduced ? 1 : 1-Math.exp(-dt*THEME.orbitDamping);
            cameraYaw=THREE.MathUtils.lerp(cameraYaw,yaw,orbitEase);
            cameraPitch=THREE.MathUtils.lerp(cameraPitch,pitch,orbitEase);
            const aimY = follow.y + 2.55;
            const wanted = zoom / Math.tan(THREE.MathUtils.degToRad(THEME.walkFov / 2));
            const vx = Math.sin(cameraYaw) * Math.cos(cameraPitch), vz = Math.cos(cameraYaw) * Math.cos(cameraPitch), vy = Math.sin(cameraPitch);
            let limit = wanted;
            for (let d = .7; d < wanted; d += .65) {
                const x = follow.x + vx * d, z = follow.z + vz * d, y = aimY + vy * d;
                if (y < World.heightAt(x,z)+.25 || district?.near(x,z,.5).some(b => b.height>0 && y < World.heightAt(x,z)+b.height + (b.kind==="prop"?0:5) && World.insideOrNear(b.pts, x, z, .45))) {
                    limit = Math.max(.65, d - .75);
                    break;
                }
            }
            cameraDistance = limit < cameraDistance ? limit : THREE.MathUtils.lerp(cameraDistance, limit, reduced ? 1 : 1 - Math.exp(-dt * 7));
            camera.position.set(follow.x + vx * cameraDistance, aimY + vy * cameraDistance, follow.z + vz * cameraDistance);
            camera.lookAt(follow.x, aimY, follow.z);
            sky.position.copy(camera.position);
            const visualTime=reduced ? 0 : time;
            sky.material.uniforms.time.value=visualTime;
            if (extra) {
                mats.visual.time.value=visualTime;
                for (const [material,gain,phase] of mats.visual.flicker) {
                    const cycle=(time+phase)%(7+phase*.21);
                    const flicker=cycle<.23 && Math.sin(cycle*79)>-.08;
                    material.color.setScalar(gain*(flicker ? .46 : 1));
                    if (material===mats.glassFlicker) material.color.setHex(0xffbc75).multiplyScalar(gain*(flicker ? .44 : 1));
                }
            }
            let litGem=null,lightDist=26;
            for (const e of entries) {
                if (!e.group) continue;
                const d = Math.hypot(e.group.position.x - pos.x, e.group.position.z - pos.z);
                e.group.visible = ready && e.reachable && d <= REVEAL;
                const archived=found(e);
                e.visual.marker.position.copy(e.group.position);
                e.visual.marker.position.y+=2+THEME.beamHeight*.5;
                gems.update(e,time,dt,d,archived,ready && e.reachable,reduced,camera,extra);
                if (!archived && e.group.visible && d<lightDist) {
                    litGem=e;
                    lightDist=d;
                }
            }
            gems.updateLight(extra ? litGem : null,lightDist,time,reduced);
            if (now - hudTick > 100) {
                hudTick = now;
                updateHUD();
            }
            atmosphere?.update(time,pos,renderedChunks.values());
            if (post) {
                try { post.render(dt); }
                catch (error) {
                    console.warn("Cyber Hunt: using direct rendering",error);
                    post.dispose();
                    post=null;
                    renderer.setRenderTarget(null);
                    renderer.render(scene,camera);
                }
            } else renderer.render(scene,camera);
        }
        function activate() { if (active || disposed)
            return; active = true; shadowDirty=true; atmosphere?.setVisible(extra && !reduced); if (!origin)
            spawn(); window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp); window.addEventListener("blur", onBlur); resize(); refreshCount(); last = performance.now(); raf = requestAnimationFrame(frame); }
        function deactivate() { if (!active)
            return; active = false; atmosphere?.setVisible(false); cancelAnimationFrame(raf); onBlur(); window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); window.removeEventListener("blur", onBlur); if (dialog.open)
            dialog.close(); }
        function useLightEffects() {
            if (!extra) return;
            extra=false;
            renderer.shadowMap.enabled=false;
            atmosphere?.setVisible(false);
            mats.visual.time.value=0;
            mats.glassFlicker.color.setHex(0xffbc75).multiplyScalar(1.42);
            for (const [material,gain] of mats.visual.flicker.slice(1)) material.color.setScalar(gain);
            post?.dispose();
            post=null;
        }
        motionPreference.addEventListener("change",event=>{
            reduced=event.matches;
            if (reduced) useLightEffects();
        },signalOptions);

        function dispose() {
            if (disposed) return;
            deactivate();
            disposed=true;
            lifetime.abort();
            observer.disconnect();
            post?.dispose();
            atmosphere?.dispose();
            for (const group of renderedChunks.values()) releaseChunk(group);
            renderedChunks.clear();
            pendingLibrary?.dispose();
            gems.dispose();
            scene.remove(gemLayer,beaconLayer);
            const resources=new Set(mats.visual.geometry.values());
            function addMaterial(material) {
                if (!material?.isMaterial) return;
                resources.add(material);
                for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
            }
            Object.values(mats).forEach(addMaterial);
            scene.traverse(object=>{
                if (object.geometry) resources.add(object.geometry);
                [].concat(object.material || []).forEach(addMaterial);
                if (object.isInstancedMesh) object.dispose();
            });
            resources.forEach(resource=>resource.dispose());
            sun.shadow.dispose();
            scene.clear();
            renderer.dispose();
            renderer.forceContextLoss();
            canvas.remove();
            hud.remove();
            dialog.remove();
        }
        window.addEventListener("pagehide",event=>{ if (!event.persisted) dispose(); },signalOptions);
        return {
            addGem(g) { const e = { gem: g, group: null, reachable: false }; entries.push(e); if (origin) {
                buildGem(e);
                refreshPlacement();
            } refreshCount(); return { setCollected() { } }; },
            flyTo([lat, lng]) { const e=entries.find(e=>Number(e.gem.lat)===Number(lat)&&Number(e.gem.lon)===Number(lng)); if(e) travelTo(e); },
            setPlayer() { }, setRoute() { }, clearRoute() { },
            dismissPopup() { if (dialog.open)
                dialog.close(); }, showPopup() { }, getContainer: () => host, onClick() { }, activate, deactivate, dispose,
            resetVirtual() { collected.clear(); save(); refreshCount(); },
            getProgress() { return { found: entries.filter(found).length, total: entries.length }; }
        };
    }
    return { create };
})();