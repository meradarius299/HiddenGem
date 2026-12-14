const noiseGLSL = `
    float hash21(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * .1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
    }
    float noise21(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
                   mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1.)), f.x), f.y);
    }
`;

export function createSky(T, theme) {
    const sky = new T.Mesh(new T.SphereGeometry(480, 40, 24), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false,
        uniforms: {
            time: { value: 0 },
            zenith: { value: new T.Color(theme.zenith) },
            middle: { value: new T.Color(theme.skyMiddle) },
            horizon: { value: new T.Color(theme.fog) },
            sunset: { value: new T.Color(theme.sunset) },
            moon: { value: new T.Color(theme.moon) }
        },
        vertexShader: `
            varying vec3 direction;
            void main() {
                direction = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }
        `,
        fragmentShader: `
            uniform float time;
            uniform vec3 zenith, middle, horizon, sunset, moon;
            varying vec3 direction;
            ${noiseGLSL}
            void main() {
                vec3 d = normalize(direction);
                float y = d.y;
                float west = pow(max(0., dot(d, normalize(vec3(-.6,.01,-1.)))), 7.);
                vec3 c = mix(horizon, middle, smoothstep(-.04,.28,y));
                c = mix(c, zenith, smoothstep(.16,.76,y));
                c += sunset * west * exp(-abs(y-.035)*10.) * .37;

                vec2 p = d.xz / (max(y, .025) + .42);
                vec2 g = p * 145.;
                vec2 cell = floor(g);
                vec2 offset = (vec2(hash21(cell+7.),hash21(cell+19.))-.5)*.51;
                float star = 1.-smoothstep(.035,.18,length(fract(g)-.5-offset));
                c += vec3(.45,.69,1.) * star * step(.952,hash21(cell))
                     * smoothstep(.11,.34,y) * (.55+.45*hash21(cell+2.));

                vec3 md = normalize(vec3(.32,.23,-1.));
                vec3 side = normalize(cross(md,vec3(0.,1.,0.)));
                vec2 uv = vec2(dot(d,side),dot(d,cross(side,md)));
                float r = length(uv);
                if (dot(d,md) > 0.) {
                    float disk = 1.-smoothstep(.025,.027,r);
                    float texture = noise21(uv*380.) * .16 + noise21(uv*122.) * .27;
                    c += moon * (.23*exp(-r*32.)+.14*exp(-r*8.));
                    c = mix(c,moon*(1.18-texture),disk);
                }

                vec2 cloudUV = p * vec2(5.,9.) + vec2(time*.013,0.);
                float n = noise21(cloudUV) * .55 + noise21(cloudUV*2.15) * .29
                        + noise21(cloudUV*4.4) * .16;
                float bank = smoothstep(.025,.085,y)*(1.-smoothstep(.25,.49,y));
                float cover = smoothstep(.49,.72,n) * bank;
                vec3 cloud = mix(zenith*.9, middle*.69 + sunset*.31, west);
                c = mix(c,cloud,cover*.78);
                c += sunset * west * bank * max(0., n-noise21(cloudUV+vec2(.07,.22))) * .15;
                gl_FragColor = vec4(c,1.);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `
    }));
    sky.renderOrder = 8;
    sky.frustumCulled = false;
    return sky;
}

export function createExplorer(T, scene, theme, quality, glowLayer) {
    const root = new T.Group(), body = new T.Group();
    root.add(body);
    scene.add(root);
    const block = new T.BoxGeometry(1,1,1);
    const sphere = new T.SphereGeometry(1, 16, 10);
    const capsule = new T.CapsuleGeometry(.5, 1, 3, 8);
    const suit = new T.MeshToonMaterial({ color: theme.suit });
    const fabric = new T.MeshToonMaterial({ color: 0x202d51 });
    const steel = new T.MeshToonMaterial({ color: 0x657894 });
    const ivory = new T.MeshToonMaterial({ color: 0xd6c2b9 });
    const visor = new T.MeshStandardMaterial({ color: 0x183553, metalness: .36, roughness: .22 });
    const strip = new T.MeshBasicMaterial({ color: new T.Color(theme.cyan).multiplyScalar(1.8) });
    const badge = new T.MeshBasicMaterial({ color: new T.Color(theme.gold).multiplyScalar(1.5) });
    function part(parent, geometry, material, x, y, z, w, h, d) {
        const mesh = new T.Mesh(geometry, material);
        mesh.position.set(x,y,z);
        mesh.scale.set(w,h,d);
        mesh.castShadow = quality.shadows && material !== strip && material !== badge;
        mesh.receiveShadow = quality.shadows;
        mesh.userData.cyberGlow = material === strip || material === badge;
        parent.add(mesh);
        return mesh;
    }
    part(body, capsule, fabric, 0,1.98,0,1.22,.67,.77);
    part(body, sphere, suit, 0,2.14,.03,.69,.65,.43);
    part(body, block, steel, 0,1.53,.03,1.03,.22,.71);
    part(body, block, badge, 0,1.53,.405,.20,.12,.026);
    part(body, capsule, ivory, 0,2.62,0,.37,.18,.36);
    part(body, sphere, fabric, 0,3.04,0,.59,.56,.58);
    part(body, sphere, ivory, 0,3.085,-.04,.554,.508,.55);
    part(body, sphere, visor, 0,3.025,.39,.516,.293,.255);
    part(body, sphere, strip, 0,3.085,.575,.44,.037,.075);
    part(body, block, strip, .40,2.36,.40,.23,.049,.045);
    part(body, capsule, steel, 0,2.06,-.47,.90,.49,.43);
    part(body, block, fabric, 0,2.08,-.715,.58,.57,.07);
    for (const x of [-.19,.19]) part(body, block, strip, x,2.10,-.77,.066,.36,.027);
    part(body, block, badge, 0,2.47,-.72,.24,.065,.037);
    const limbs = [];
    function joint(parent,x,y,z) {
        const group = new T.Group();
        group.position.set(x,y,z);
        parent.add(group);
        return group;
    }
    for (const side of [-1,1]) {
        part(body,sphere,steel,side*.54,3.05,0,.126,.21,.23);
        part(body,sphere,strip,side*.623,3.05,0,.054,.096,.096);
        const hip = joint(body,side*.28,1.47,0), knee = joint(hip,0,-.61,0);
        const arm = joint(body,side*.67,2.40,0), elbow = joint(arm,0,-.49,0);
        part(hip,capsule,fabric,0,-.29,0,.38,.35,.40);
        part(knee,capsule,suit,0,-.29,0,.34,.31,.38);
        part(knee,sphere,steel,0,-.13,.14,.20,.23,.15);
        part(knee,block,fabric,0,-.63,.105,.43,.28,.66);
        part(knee,block,badge,0,-.70,.415,.33,.041,.045);
        part(arm,sphere,suit,0,-.07,0,.25,.29,.26);
        part(arm,capsule,fabric,0,-.28,0,.34,.25,.34);
        part(elbow,capsule,suit,0,-.18,0,.33,.24,.32);
        part(elbow,sphere,ivory,0,-.43,0,.153,.18,.15);
        limbs.push({ hip,knee,arm,elbow,side });
    }

    const shadow = new T.Mesh(new T.PlaneGeometry(3.9,3.9), makeDecal(T, 0x030619, .60));
    shadow.rotation.x = -Math.PI/2;
    const halo = new T.Mesh(new T.RingGeometry(1.08,1.12,48), new T.MeshBasicMaterial({
        color: theme.cyan, transparent: true, opacity: .63, depthWrite: false
    }));
    halo.rotation.x = -Math.PI/2;
    root.add(shadow, halo);

    const trailCount = quality.trail;
    let trail, pointer = 0, ticket = 0, phase = 0, gait = 0, pace = 0;
    const last = new T.Vector3(), trailItems = [];
    const dummy = new T.Object3D(), color = new T.Color(theme.cyan);
    if (trailCount) {
        const mat = new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, opacity: .53, depthWrite: false });
        trail = new T.InstancedMesh(new T.CircleGeometry(1,12), mat, trailCount);
        trail.frustumCulled = false;
        trail.instanceMatrix.setUsage(T.DynamicDrawUsage);
        trail.userData.cyberGlow = true;
        trail.layers.enable(glowLayer);
        for (let i=0; i<trailCount; i++) {
            trailItems.push({ p: new T.Vector3(), life: 0 });
            dummy.scale.setScalar(0);
            dummy.updateMatrix();
            trail.setMatrixAt(i,dummy.matrix);
            trail.setColorAt(i,color);
        }
        scene.add(trail);
    }

    function update(dt, pos, moving, running, slope, reduced, extra) {
        shadow.visible = halo.visible = slope < .15;
        shadow.position.y = pos.y > .01 ? .14 : .082;
        halo.position.y = pos.y > .01 ? .17 : .125;
        const alpha = 1-Math.exp(-dt*12);
        gait = T.MathUtils.lerp(gait, moving && !reduced ? 1 : 0, reduced ? 1 : alpha);
        pace = T.MathUtils.lerp(pace, running && !reduced ? 1 : 0, reduced ? 1 : alpha);
        phase += dt * (8.5 + pace*4.8);
        body.position.y = Math.abs(Math.sin(phase)) * gait * (.09+pace*.09);
        body.rotation.x = gait*(.035 + .13*pace);
        body.rotation.z = Math.cos(phase)*gait*.04;
        for (const limb of limbs) {
            const swing = Math.sin(phase)*limb.side;
            limb.hip.rotation.x = swing*gait*(.53+.31*pace);
            limb.knee.rotation.x = -Math.max(0,-swing)*gait*(.42+.69*pace);
            limb.arm.rotation.x = -swing*gait*(.40+.33*pace);
            limb.elbow.rotation.x = -.20 - gait*(.15+.58*pace);
        }
        if (!trail) return;
        trail.visible = extra && !reduced;
        if (!trail.visible) return;
        if (last.distanceToSquared(pos) > 16) trailItems.forEach(item => { item.life = 0; });
        if (moving && (ticket -= dt) <= 0) {
            const item = trailItems[pointer];
            item.p.set(pos.x+Math.sin(phase)*.36,pos.y+.17,pos.z);
            item.life = 1;
            pointer = (pointer+1)%trailCount;
            ticket = running ? .042 : .075;
        }
        last.copy(pos);
        dummy.rotation.set(-Math.PI/2,0,0);
        for (let i=0; i<trailCount; i++) {
            const item = trailItems[i];
            item.life = Math.max(0,item.life-dt*1.6);
            dummy.position.copy(item.p);
            dummy.scale.setScalar(item.life*.29);
            dummy.updateMatrix();
            trail.setMatrixAt(i,dummy.matrix);
            trail.setColorAt(i,color.copy(strip.color).multiplyScalar(item.life*.88));
        }
        trail.instanceMatrix.needsUpdate = trail.instanceColor.needsUpdate = true;
    }
    return { root, body, update };
}

function makeDecal(T, color, opacity) {
    return new T.ShaderMaterial({
        transparent: true, depthWrite: false, fog: true,
        uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), tint: {value:new T.Color(color)}, opacity:{value:opacity} },
        vertexShader: `
            varying vec2 coord;
            #include <fog_pars_vertex>
            void main() {
                coord = uv;
                vec4 mvPosition = modelViewMatrix * vec4(position,1.);
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }
        `,
        fragmentShader: `
            varying vec2 coord;
            uniform vec3 tint;
            uniform float opacity;
            #include <fog_pars_fragment>
            void main() {
                float a = 1.-smoothstep(.10,.50,length(coord-.5));
                gl_FragColor = vec4(tint,opacity*a*a);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
                #include <fog_fragment>
            }
        `
    });
}

export function createGemVisuals(T, scene, theme, quality, glowLayer) {
    const crystalGeo = new T.OctahedronGeometry(1.12);
    const pedestalGeo = new T.CylinderGeometry(1.2,1.52,.40,8);
    const rimGeo = new T.RingGeometry(1.49,1.59,48);
    const groundGeo = new T.PlaneGeometry(7.5,7.5);
    const checkGeo = new T.BoxGeometry(1,1,1);
    const liveMat = new T.MeshStandardMaterial({
        color: theme.gold, emissive: theme.gold, emissiveIntensity: theme.gemEmission, flatShading: true, roughness: .26
    });
    const foundMat = new T.MeshToonMaterial({ color: theme.archived, emissive: 0x125751, emissiveIntensity: .42 });
    const baseMat = new T.MeshToonMaterial({ color: 0x424365 });
    const rimMat = new T.MeshBasicMaterial({ color: theme.gold, side:T.DoubleSide, depthWrite:false });
    const archivedRim = new T.MeshBasicMaterial({ color: theme.archived, side:T.DoubleSide, depthWrite:false });
    const pool = makeDecal(T, theme.gold, .29);
    const beamGeo = new T.CylinderGeometry(1.68,.22,theme.beamHeight,16,1,true);
    const beamMat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: true,
        uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), tint:{value:new T.Color(theme.gold)}, time:{value:0} },
        vertexShader: `
            varying vec2 coord;
            varying vec3 viewNormal, eye;
            varying float cameraFade;
            #include <fog_pars_vertex>
            void main() {
                coord=uv;
                cameraFade=smoothstep(2.4,7.,length(cameraPosition.xz-modelMatrix[3].xz));
                vec4 mvPosition=modelViewMatrix*vec4(position,1.);
                viewNormal=normalize(normalMatrix*normal);
                eye=-mvPosition.xyz;
                gl_Position=projectionMatrix*mvPosition;
                #include <fog_vertex>
            }
        `,
        fragmentShader: `
            uniform float time;
            uniform vec3 tint;
            varying vec2 coord;
            varying vec3 viewNormal,eye;
            varying float cameraFade;
            #include <fog_pars_fragment>
            void main() {
                float axial=smoothstep(0.,.05,coord.y)*(1.-smoothstep(.32,1.,coord.y));
                float core=pow(abs(dot(normalize(viewNormal),normalize(eye))),2.1);
                float waves=.82+.18*cos(coord.y*22.-time*2.4);
                gl_FragColor=vec4(tint*1.2,axial*core*waves*cameraFade*.49);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
                #include <fog_fragment>
            }
        `
    });
    beamMat.forceSinglePass = true;
    const sparkGeo = new T.BufferGeometry();
    const points = new Float32Array(quality.sparkles * 3);
    for (let i=0; i<quality.sparkles; i++) {
        const angle = i*2.399963, r = .70+(i%7)*.21;
        points.set([Math.cos(angle)*r,(i%11)*.29,Math.sin(angle)*r],i*3);
    }
    sparkGeo.setAttribute("position",new T.BufferAttribute(points,3));
    const sparkMat = new T.ShaderMaterial({
        transparent:true, depthWrite:false, blending:T.AdditiveBlending,
        uniforms:{ time:{value:0}, tint:{value:new T.Color(theme.gold)}, ratio:{value:quality.pixelRatio} },
        vertexShader:`
            uniform float time,ratio;
            attribute float seed;
            varying float sparkle;
            void main() {
                vec3 p=position;
                p.y=mod(p.y+time*(.54+fract(seed*.647)*.46),3.3);
                sparkle=sin(p.y/3.3*3.14159)*pow(.5+.5*sin(time*3.+seed*2.1),2.);
                vec4 mv=modelViewMatrix*vec4(p,1.);
                gl_Position=projectionMatrix*mv;
                gl_PointSize=ratio*clamp(50./max(1.,-mv.z),1.,5.);
            }
        `,
        fragmentShader:`
            uniform vec3 tint;
            varying float sparkle;
            void main() {
                float r=length(gl_PointCoord-.5);
                gl_FragColor=vec4(tint*2.,sparkle*(1.-smoothstep(.03,.5,r)));
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `
    });
    sparkGeo.setAttribute("seed",new T.Float32BufferAttribute(Array.from({length:quality.sparkles},(_,i)=>i),1));
    const light = quality.extra ? new T.PointLight(theme.gold,0,13,2) : null;
    if (light) scene.add(light);

    function build(group, archived) {
        const base = new T.Mesh(pedestalGeo,baseMat);
        base.position.y=.24;
        base.receiveShadow=quality.shadows;
        const rim = new T.Mesh(rimGeo,archived ? archivedRim : rimMat);
        rim.rotation.x=-Math.PI/2;
        rim.position.y=.17;
        const decal = new T.Mesh(groundGeo,pool);
        decal.rotation.x=-Math.PI/2;
        decal.position.y=.165;
        const crystal = new T.Mesh(crystalGeo,archived ? foundMat : liveMat);
        const check = new T.Group();
        for (const [x,y,a,len] of [[-.27,-.11,-.72,.52],[.17,.03,.87,1.02]]) {
            const mesh = new T.Mesh(checkGeo,archivedRim);
            mesh.position.set(x,y,0);
            mesh.rotation.z=a;
            mesh.scale.set(len,.14,.14);
            check.add(mesh);
        }
        check.position.y=1.62;
        group.add(base,decal,rim,crystal,check);
        const marker = new T.Mesh(beamGeo,beamMat);
        marker.position.y=2+theme.beamHeight*.5;
        marker.visible=false;
        marker.userData.cyberGlow=true;
        marker.layers.enable(glowLayer);
        const spark = new T.Points(sparkGeo,sparkMat);
        spark.position.y=.57;
        spark.frustumCulled=false;
        spark.userData.cyberGlow=true;
        group.add(spark);
        return { crystal,rim,decal,check,marker,spark };
    }
    function update(entry, time, dt, dist, archived, visible, reduced, camera, extra) {
        const {crystal,rim,decal,check,marker,spark} = entry.visual;
        crystal.material = archived ? foundMat : liveMat;
        crystal.userData.cyberGlow = !archived;
        if (archived) crystal.layers.disable(glowLayer);
        else crystal.layers.enable(glowLayer);
        rim.material = archived ? archivedRim : rimMat;
        decal.visible = !archived;
        check.visible = archived;
        crystal.visible = !archived;
        check.rotation.y = Math.atan2(camera.position.x-entry.group.position.x,camera.position.z-entry.group.position.z);
        const cameraOffset=Math.hypot(camera.position.x-marker.position.x,camera.position.z-marker.position.z);
        marker.visible = visible && !archived && dist < quality.beamRange && cameraOffset>2.4;
        marker.scale.x = marker.scale.z = extra ? 1 : .63;
        spark.visible = !archived && extra && quality.sparkles > 0 && !reduced;
        crystal.position.y = 2.35 + (reduced ? 0 : Math.sin(time*2.1 + entry.group.position.x)*.34);
        crystal.scale.set(.86,1.37,.86);
        if (!reduced) crystal.rotation.y += dt*.83;
        beamMat.uniforms.time.value = reduced ? 0 : time;
        sparkMat.uniforms.time.value = reduced ? 0 : time;
    }
    function updateLight(entry, dist, time, reduced) {
        liveMat.emissiveIntensity = theme.gemEmission*(reduced ? 1 : .94+.12*Math.sin(time*2.1));
        if (!light) return;
        light.intensity = entry ? theme.gemLight*(1-T.MathUtils.smoothstep(dist,10,26))*(reduced ? 1 : .90+.18*Math.sin(time*2.1)) : 0;
        if (entry) {
            light.position.copy(entry.group.position);
            light.position.y+=2.6;
        }
    }
    function dispose() {
        for (const resource of [crystalGeo,pedestalGeo,rimGeo,groundGeo,checkGeo,beamGeo,sparkGeo,
            liveMat,foundMat,baseMat,rimMat,archivedRim,pool,beamMat,sparkMat]) resource.dispose();
        if (light) scene.remove(light);
    }
    return { build,update,updateLight,dispose };
}