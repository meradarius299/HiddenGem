"use strict";
// Virtual exploration never writes GPS coordinates or real-world rewards.
window.HiddenGemCyber = (() => {
    const WALK = 5.5, RUN = 10, REVEAL = 65, COLLECT = 9, RADAR = 220;
    const MOVE = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"]);
    async function create(host) {
        const THREE = await import("three");
        const World = window.HiddenGemCyberWorld;
        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        const canvas = renderer.domElement;
        host.append(canvas);
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x71668b);
        scene.fog = new THREE.Fog(0x71668b, 105, 290);
        const camera = new THREE.PerspectiveCamera(54, 1, .1, 650);
        scene.add(new THREE.HemisphereLight(0xe4d8ff, 0x65536b, 1.8));
        const sun = new THREE.DirectionalLight(0xffd0ad, 2.0);
        sun.position.set(-65, 95, 20);
        sun.target.position.set(0, 0, -45);
        scene.add(sun, sun.target);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        Object.assign(sun.shadow.camera, { left: -88, right: 88, top: 92, bottom: -92, near: 1, far: 240 });
        sun.shadow.camera.updateProjectionMatrix();
        sun.shadow.bias = -.00025;
        sun.shadow.normalBias = .12;
        const rim = new THREE.DirectionalLight(0x9ab8ff, .65);
        rim.position.set(50, 30, -100);
        scene.add(rim);
        // Painted twilight: gradient, soft cloud shapes, moon and stars.
        const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 40, 28), new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false, toneMapped: false,
            uniforms: {
                skyTime: {value:0},
                top: { value: new THREE.Color(0x252747) },
                mid: { value: new THREE.Color(0x75649b) },
                horizon: { value: new THREE.Color(0xd99da9) },
                cloud: { value: new THREE.Color(0xe8c5c6) },
                moon: { value: new THREE.Color(0xffefcf) }
            },
            vertexShader: `varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
            fragmentShader: `
                varying vec3 vDir;
                uniform vec3 top,mid,horizon,cloud,moon;
                uniform float skyTime;
                float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
                float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
                void main(){
                    vec3 d=normalize(vDir);
                    vec3 col=mix(horizon,mid,smoothstep(-.05,.40,d.y));
                    col=mix(col,top,smoothstep(.35,.95,d.y));
                    float angle=atan(d.x,-d.z);
                    vec2 uv=vec2(angle*3.1+skyTime*.009,d.y*13.0);
                    float n=noise(uv)+.35*noise(uv*2.7);
                    float band=smoothstep(.08,.15,d.y)*(1.0-smoothstep(.32,.43,d.y));
                    col=mix(col,cloud,smoothstep(.70,1.03,n)*band*.40);
                    vec3 md=normalize(vec3(.32,.29,-1.0));
                    float dist=length(d-md);
                    col=mix(col,moon,(1.0-smoothstep(.035,.12,dist))*.15);
                    col=mix(col,moon,1.0-smoothstep(.028,.031,dist));
                    vec2 stars=vec2(angle*100.0,d.y*90.0), cell=floor(stars);
                    float st=(1.0-smoothstep(.035,.11,length(fract(stars)-.5)))*step(.985,hash(cell))*smoothstep(.38,.70,d.y);
                    col+=st*.45;
                    gl_FragColor=vec4(col,1.0);
                    #include <colorspace_fragment>
                }`
        }));
        sky.renderOrder = -100;
        scene.add(sky);
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshToonMaterial({ color: 0x66576f }));
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -.12;
        ground.receiveShadow = true;
        scene.add(ground);
        const tileLayer = new THREE.Group(), gemLayer = new THREE.Group();
        scene.add(tileLayer, gemLayer);
        const mats = World.createMaterials(THREE);
        const entries = [];
        let district = null;
        const renderedChunks = new Map();
        let assetLibrary=null, assetRevision=0, atmosphere=null;
        // Start in the existing procedural world. Upgrade chunks asynchronously
        // only after local models have settled; a failed loader never blocks play.
        import('./cyber-assets.js').then(({createAssetLibrary})=>{
            const library=createAssetLibrary(THREE);
            return library.preload().then(()=>{
                if(library.count){assetLibrary=library;assetRevision++;}
                console.info(`Cyber Hunt: ${library.count} local model templates loaded.`);
            });
        }).catch(error=>console.warn('Cyber Hunt: using procedural assets',error));
        import('./cyber-effects.js').then(({createAtmosphere})=>{
            atmosphere=createAtmosphere(THREE,scene,window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            atmosphere.setVisible(active);
        }).catch(error=>console.warn('Cyber Hunt: atmosphere unavailable',error));
        let lastStream = -Infinity, overview = false;
        const keys = new Set(), touches = new Map();
        let origin = null, active = false;
        let raf = 0, last = 0, time = 0, yaw = 0, zoom = 6.3, nearest = null, ready = false;
        let pitch = .16, cameraDistance = 12.5;
        let target = null, drag = null, hudTick = 0, noticeUntil = 0, facing = 0;

        const pos = new THREE.Vector3(), follow = new THREE.Vector3();
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
        // The small explorer uses simple meshes, no external models or assets.
        const avatar = new THREE.Group(), body = new THREE.Group();
        avatar.add(body);
        scene.add(avatar);
        const mat = (color, emissive = 0) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: .5, roughness: .65 });
        const suit = mat(0x317d92), dark = mat(0x152338), face = mat(0xd8b69b), visor = mat(0x54f1ed, 0x27b9bd), gold = mat(0xf6c776, 0x775019);
        function part(parent, geo, material, x, y, z) { const o = new THREE.Mesh(geo, material); o.position.set(x, y, z); parent.add(o); return o; }
        part(body, new THREE.BoxGeometry(1.05, 1.25, .65), suit, 0, 1.95, 0);
        part(body, new THREE.SphereGeometry(.55, 16, 12), dark, 0, 3.05, 0);
        part(body, new THREE.BoxGeometry(.78, .32, .14), visor, 0, 3.03, .47);
        part(body, new THREE.BoxGeometry(.63, .9, .35), gold, 0, 1.94, -.48);
        const limbs = [];
        for (const s of [-1, 1]) {
            const leg = new THREE.Group();
            leg.position.set(s * .28, 1.35, 0);
            body.add(leg);
            part(leg, new THREE.BoxGeometry(.37, 1.05, .4), dark, 0, -.52, 0);
            part(leg, new THREE.BoxGeometry(.43, .3, .65), suit, 0, -1.05, .13);
            const arm = new THREE.Group();
            arm.position.set(s * .75, 2.43, 0);
            body.add(arm);
            part(arm, new THREE.BoxGeometry(.36, .95, .38), suit, 0, -.4, 0);
            part(arm, new THREE.BoxGeometry(.36, .24, .38), face, 0, -.95, 0);
            limbs.push({ leg, arm, s });
        }
        body.traverse(o => { if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
        } });
        const shadow = part(avatar, new THREE.CircleGeometry(1.35, 32), new THREE.MeshBasicMaterial({ color: 0x050c13, transparent: true, opacity: .65, depthWrite: false }), 0, .08, 0);
        shadow.rotation.x = -Math.PI / 2;
        const halo = part(avatar, new THREE.RingGeometry(1.38, 1.53, 40), new THREE.MeshBasicMaterial({ color: 0x60e5e5, transparent: true, opacity: .8, side: THREE.DoubleSide }), 0, .12, 0);
        halo.rotation.x = -Math.PI / 2;
        const marker = part(avatar, new THREE.OctahedronGeometry(.42), new THREE.MeshBasicMaterial({ color: 0x7afff4, depthTest: false, depthWrite: false }), 0, 4.55, 0);
        marker.renderOrder = 10;
        const crystalGeo = new THREE.OctahedronGeometry(1.4), ringGeo = new THREE.RingGeometry(1.9, 2.15, 40);
        const crystalMat = mat(0xffc66b, 0xffa32e), ringMat = new THREE.MeshBasicMaterial({ color: 0xffce73, side: THREE.DoubleSide, transparent: true, opacity: .75 });
        const foundMat = mat(0x52cdb5, 0x146e62);
        function buildGem(e) {
            if (e.group)
                gemLayer.remove(e.group);
            e.group = null;
            e.reachable = false;
            const [x, z] = World.gemPosition(e.gem.id);
            e.original = [x, z];
            if (!Number.isFinite(x) || !Number.isFinite(z) || !inDistrict(x, z, 2))
                return;
            const g = new THREE.Group();
            g.position.set(x, World.heightAt(x,z), z);
            e.group = g;
            e.crystal = part(g, crystalGeo, found(e) ? foundMat : crystalMat, 0, 3, 0);
            e.crystal.scale.y = 1.45;
            e.ring = part(g, ringGeo, ringMat, 0, .15, 0);
            e.ring.rotation.x = -Math.PI / 2;
            g.visible = false;
            gemLayer.add(g);
        }
        // Dedicated HUD; all text is created safely, including user-generated stories.
        const hud = node("div", "hunt-hud"), brand = node("div", "hunt-panel hunt-brand");
        const kicker = node("div", "hunt-kicker", "ILLUSTRATED DISTRICT / VIRTUAL EXPLORATION");
        brand.append(kicker, node("div", "hunt-title", "CYBER HUNT"));
        const count = node("div", "hunt-count");
        brand.append(count);
        const objective = node("div", "hunt-panel hunt-objective");
        const mission = node("div", "hunt-kicker", "SIGNAL SCANNER"), signal = node("div", "hunt-signal", "Scanning…"), meter = node("div", "hunt-meter"), fill = node("span");
        meter.append(fill);
        const hint = node("div", "hunt-small", "Explore the streets to reveal a gem.");
        const collectBtn = button("Discover gem [E]", "hunt-action", () => discover(nearest));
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
        const credit = node("span", "hunt-credit", "Open City · fictional world · virtual discoveries");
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
        hud.append(brand, objective, mapPanel, guide, status, pad, credit);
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
                return; collected.add(String(e.gem.id)); save(); e.crystal.material = foundMat; refreshCount(); dialog.replaceChildren(node("div", "hunt-kicker", "VIRTUAL GEM COLLECTED"), node("h2", "", e.gem.name), node("p", "", "Added to your virtual collection. Real-world keys and rewards are unchanged."), close); say("Virtual gem collected!", 3); };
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
        // The entire fictional scene shares a single coordinate system.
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
            tileLayer.add(group);
            renderedChunks.set(c.id,group);
        }
        function streamChunks(now,force=false) {
            if(!district || (!force && now-lastStream<300)) return;
            lastStream=now;
            const sorted=[...district.chunks].sort((a,b)=>chunkDistance(a,pos.x,pos.z)-chunkDistance(b,pos.x,pos.z));
            const current=World.zoneAt(district,pos.x,pos.z);
            loadChunk(current);
            // Add at most one neighboring mesh per interval to spread CPU work.
            if(!force) {
                const next=sorted.find(c=>chunkDistance(c,pos.x,pos.z)<115&&!renderedChunks.has(c.id));
                if(next) loadChunk(next);
                else {
                    const stale=sorted.find(c=>chunkDistance(c,pos.x,pos.z)<175 && renderedChunks.has(c.id) && renderedChunks.get(c.id).userData.assetRevision!==assetRevision);
                    if(stale) loadChunk(stale,true);
                }
            }
            for(const c of district.chunks) {
                const g=renderedChunks.get(c.id);
                if(!g) continue;
                const d=chunkDistance(c,pos.x,pos.z);
                g.visible=d<175;
                if(d>290) {
                    releaseChunk(g);
                    renderedChunks.delete(c.id);
                }
            }
            kicker.textContent=`${current.label} / OPEN CITY`;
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
            // Optional express travel only: every neighborhood is also walkable.
            const safe=clearPoint(zone.dx,zone.dz,30);
            if(!safe) return;
            keys.clear();touches.clear();nearest=null;
            pos.set(safe[0],World.heightAt(...safe),safe[1]);
            follow.copy(pos);facing=Math.PI;body.rotation.y=facing;yaw=0;cameraDistance=12.5;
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
        canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
        canvas.addEventListener("pointermove", e => { if (!drag || drag.id !== e.pointerId)
            return; yaw -= (e.clientX - drag.x) * .006; pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * .004, .10, 1.15); drag.x = e.clientX; drag.y = e.clientY; });
        const stopDrag = () => drag = null;
        canvas.addEventListener("pointerup", stopDrag);
        canvas.addEventListener("pointercancel", stopDrag);
        canvas.addEventListener("lostpointercapture", stopDrag);
        canvas.addEventListener("wheel", e => { e.preventDefault(); zoom = THREE.MathUtils.clamp(zoom * Math.exp(e.deltaY * .001), 5.5, 65); resize(); }, { passive: false });
        function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h)
            return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
        new ResizeObserver(resize).observe(host);
        function drawRadar() {
            const c = mapCanvas.getContext("2d"), n = 220;
            const scale=overview? .34:1;
            const cx=overview?0:pos.x,cz=overview?-44:pos.z;
            const x=v=>110+(v-cx)*scale,z=v=>110+(v-cz)*scale;
            c.clearRect(0, 0, n, n);
            c.fillStyle = "#142633";
            c.fillRect(0, 0, n, n);
            c.lineWidth = 1;
            c.strokeStyle = "#28434e";
            for (let i = 0; i < n; i += 22) {
                c.beginPath();
                c.moveTo(i, 0);
                c.lineTo(i, n);
                c.moveTo(0, i);
                c.lineTo(n, i);
                c.stroke();
            }
            if (district) {
                c.fillStyle = "#50445f";
                c.fillRect(x(-12.8), z(-111), 25.6*scale, 39*scale);
                if(overview) for(const q of district.chunks){const b=q.bounds;c.strokeStyle="#655c85";c.strokeRect(x(b[0]),z(b[1]),200*scale,200*scale);}
                for (const b of district.buildings) {
                    if (!overview && (b.bounds[2] < pos.x - 110 || b.bounds[0] > pos.x + 110 || b.bounds[3] < pos.z - 110 || b.bounds[1] > pos.z + 110))
                        continue;
                    c.fillStyle = "#39515e";
                    c.beginPath();
                    b.pts.forEach(([a, d], i) => i ? c.lineTo(x(a), z(d)) : c.moveTo(x(a), z(d)));
                    c.closePath();
                    c.fill();
                }
                for (const r of district.roads) {
                    c.strokeStyle = "#72838c";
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
                    c.fillStyle="#30283f";c.fillRect(tx-31,tz-5,62,10);
                    c.fillStyle="#e8d5f1";c.fillText(names[q.label]||q.label,tx,tz);
                }
            }
            c.strokeStyle = "#3d6270";
            c.lineWidth = 1;
            for (const r of overview?[]:[45, 90]) {
                c.beginPath();
                c.arc(110, 110, r, 0, Math.PI * 2);
                c.stroke();
            }
            for (const e of entries) {
                if (!e.group || (!e.group.visible && !(overview && found(e)))) continue;
                const p = e.group.position;
                c.fillStyle = found(e) ? "#55ccb9" : "#ffcd76";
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
                    c.fillStyle="#ffcd76";c.beginPath();c.arc(ax,az,3.8,0,Math.PI*2);c.fill();
                }
            }
            c.save();
            c.translate(x(pos.x), z(pos.z));
            c.rotate(-facing);
            c.fillStyle = "#6cf0ec";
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
            hint.textContent = nearest ? "Press E to read the story." : !goal ? "All virtual gems discovered. Explore the city!" : d > RADAR ? `Head toward ${World.zoneAt(district,goal.group.position.x,goal.group.position.z).label.toLowerCase()}. Follow the gold radar dot.` : "Follow the gold radar dot. Gems appear within 65 m.";
            collectBtn.disabled = !ready || !nearest;
            collectBtn.textContent = nearest && found(nearest) ? "Read story [E]" : "Discover gem [E]";
            drawRadar();
        }
        function frame(now) {
            if (!active)
                return;
            raf = requestAnimationFrame(frame);
            const dt = Math.min(.05, (now - last) / 1000 || 0);
            last = now;
            time += dt;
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
            // The ring is hidden on inclines to avoid clipping through the ramp.
            const slope = Math.abs(World.heightAt(pos.x+.7,pos.z)-World.heightAt(pos.x-.7,pos.z)) + Math.abs(World.heightAt(pos.x,pos.z+.7)-World.heightAt(pos.x,pos.z-.7));
            shadow.visible = halo.visible = slope < .15;
            shadow.position.y = pos.y > .01 ? .14 : .08;
            halo.position.y = pos.y > .01 ? .17 : .12;
            const a = Math.atan2(Math.sin(facing - body.rotation.y), Math.cos(facing - body.rotation.y));
            body.rotation.y += a * Math.min(1, dt * 14);
            for (const l of limbs) {
                const swing = moving && !reduced ? Math.sin(time * 10) * .6 * l.s : 0;
                l.leg.rotation.x = swing;
                l.arm.rotation.x = -swing;
            }
            follow.lerp(pos, reduced ? 1 : 1 - Math.exp(-dt * 9));
            sun.position.set(follow.x-65,95,follow.z+65);
            sun.target.position.set(follow.x,0,follow.z);
            const aimY = follow.y + 2.55;
            const wanted = zoom / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            const vx = Math.sin(yaw) * Math.cos(pitch), vz = Math.cos(yaw) * Math.cos(pitch), vy = Math.sin(pitch);
            let limit = wanted;
            // Shorten the orbit before the camera passes into solid architecture.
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
            sky.material.uniforms.skyTime.value=reduced?0:time;
            for (const e of entries) {
                if (!e.group)
                    continue;
                const d = Math.hypot(e.group.position.x - pos.x, e.group.position.z - pos.z);
                e.group.visible = ready && e.reachable && d <= REVEAL;
                e.crystal.position.y = 3 + (reduced ? 0 : Math.sin(time * 2) * .35);
                if (!reduced)
                    e.crystal.rotation.y += dt * .85;
            }
            if (now - hudTick > 100) {
                hudTick = now;
                updateHUD();
            }
            atmosphere?.update(time,pos);
            renderer.render(scene, camera);
        }
        function activate() { if (active)
            return; active = true; atmosphere?.setVisible(true); if (!origin)
            spawn(); window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp); window.addEventListener("blur", onBlur); resize(); refreshCount(); last = performance.now(); raf = requestAnimationFrame(frame); }
        function deactivate() { if (!active)
            return; active = false; atmosphere?.setVisible(false); cancelAnimationFrame(raf); onBlur(); window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); window.removeEventListener("blur", onBlur); if (dialog.open)
            dialog.close(); }
        return {
            addGem(g) { const e = { gem: g, group: null, reachable: false }; entries.push(e); if (origin) {
                buildGem(e);
                refreshPlacement();
            } refreshCount(); return { setCollected() { } }; },
            flyTo([lat, lng]) { const e=entries.find(e=>Number(e.gem.lat)===Number(lat)&&Number(e.gem.lon)===Number(lng)); if(e) travelTo(e); },
            setPlayer() { }, setRoute() { }, clearRoute() { },
            dismissPopup() { if (dialog.open)
                dialog.close(); }, showPopup() { }, getContainer: () => host, onClick() { }, activate, deactivate,
            resetVirtual() { collected.clear(); save(); entries.forEach(e => { if (e.crystal)
                e.crystal.material = crystalMat; }); refreshCount(); },
            getProgress() { return { found: entries.filter(found).length, total: entries.length }; }
        };
    }
    return { create };
})();