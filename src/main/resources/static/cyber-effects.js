export function createAtmosphere(T, scene, reducedMotion, quality, theme) {
    const radius = 38;
    const count = quality.motes;
    const random = i => {
        const r = Math.sin(i*127.1+311.7)*43758.5453;
        return r-Math.floor(r);
    };
    const position = new Float32Array(count*3);
    const seeds = new Float32Array(count);
    for (let i=0; i<count; i++) {
        position.set([(random(i*3)-.5)*radius*2,random(i*3+1)*12,
            (random(i*3+2)-.5)*radius*2],i*3);
        seeds[i]=random(i+800);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position",new T.BufferAttribute(position,3));
    geometry.setAttribute("seed",new T.BufferAttribute(seeds,1));
    const material = new T.ShaderMaterial({
        uniforms: {
            time:{value:0}, center:{value:new T.Vector3()},
            ratio:{value:quality.pixelRatio}, tint:{value:new T.Color(theme.rain)}
        },
        transparent:true, depthWrite:false, blending:T.AdditiveBlending,
        vertexShader:`
            uniform float time,ratio;
            uniform vec3 center;
            attribute float seed;
            varying float opacity,kind;
            void main() {
                vec3 p=position;
                kind=step(.49,seed);
                p.x+=time*(.21+kind*.60);
                p.y=1.+mod(p.y+mix(sin(time*.8+seed*22.)*.64,-time*(8.+seed*4.),kind),12.);
                p.xz=mod(p.xz-center.xz+38.,76.)-38.+center.xz;
                vec4 mv=modelViewMatrix*vec4(p,1.);
                gl_Position=projectionMatrix*mv;
                gl_PointSize=ratio*clamp(mix(37.,94.,kind)/max(1.,-mv.z),1.,9.);
                opacity=(1.-smoothstep(19.,38.,length(p.xz-center.xz)))*mix(.28,.18,kind);
            }
        `,
        fragmentShader:`
            uniform vec3 tint;
            varying float opacity,kind;
            void main() {
                vec2 p=gl_PointCoord-.5;
                float mote=1.-smoothstep(.07,.5,length(p));
                float line=exp(-abs(p.x+p.y*.22)*22.)*(1.-smoothstep(.14,.49,abs(p.y)));
                gl_FragColor=vec4(mix(vec3(.49,.68,.84),tint,kind),opacity*mix(mote,line,kind));
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `
    });
    const cloud = new T.Points(geometry,material);
    cloud.frustumCulled=false;
    cloud.visible=!reducedMotion;
    scene.add(cloud);

    const steamGeometry = new T.BufferGeometry();
    const steamPositions = new Float32Array(quality.steam * 3);
    const steamSeeds = new Float32Array(quality.steam);
    for (let i=0;i<steamSeeds.length;i++) steamSeeds[i]=random(i+513);
    steamGeometry.setAttribute("position",new T.BufferAttribute(steamPositions,3).setUsage(T.DynamicDrawUsage));
    steamGeometry.setAttribute("seed",new T.BufferAttribute(steamSeeds,1));
    steamGeometry.setDrawRange(0,0);
    const steamMaterial = new T.ShaderMaterial({
        uniforms:{time:material.uniforms.time,ratio:material.uniforms.ratio,height:{value:1}},
        transparent:true,depthWrite:false,
        vertexShader:`
            uniform float time,ratio,height;
            attribute float seed;
            varying float opacity,phase;
            void main() {
                phase=fract(time*.28+seed);
                vec3 p=position+vec3(phase*(.55+seed),phase*(2.+seed*1.6),sin(seed*35.)*phase*.95);
                vec4 mv=modelViewMatrix*vec4(p,1.);
                gl_Position=projectionMatrix*mv;
                gl_PointSize=ratio*clamp(height*mix(.32,1.85,phase)/max(2.,-mv.z),2.,58.);
                opacity=smoothstep(0.,.20,phase)*(1.-smoothstep(.4,1.,phase))*.18;
            }
        `,
        fragmentShader:`
            varying float opacity,phase;
            void main() {
                vec2 p=gl_PointCoord-.5;
                float r=length(p)+.037*sin(p.x*29.+phase*8.)*cos(p.y*25.);
                float a=1.-smoothstep(.07,.49,r);
                gl_FragColor=vec4(.34,.40,.57,opacity*a*a);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `
    });
    const steam = new T.Points(steamGeometry,steamMaterial);
    steam.frustumCulled=false;
    scene.add(steam);
    let nextRefresh=-1;
    function update(time,pos,chunks) {
        if (!cloud.visible) return;
        material.uniforms.time.value=time;
        material.uniforms.center.value.copy(pos);
        if (time < nextRefresh) return;
        nextRefresh=time+.37;
        const vents=[];
        for (const chunk of chunks) {
            if (!chunk.visible) continue;
            for (const [x,y,z] of chunk.userData.cyberVents || []) {
                const px=x+chunk.position.x,pz=z+chunk.position.z;
                const d=(px-pos.x)**2+(pz-pos.z)**2;
                if (d<48**2) vents.push({px,y,pz,d});
            }
        }
        vents.sort((a,b)=>a.d-b.d);
        let cursor=0;
        for (const {px,y,pz} of vents.slice(0,6)) {
            for (let i=0;i<12 && cursor<quality.steam;i++,cursor++) {
                steamPositions.set([px+(random(cursor)-.5)*.51,y,pz+(random(cursor+3)-.5)*.55],cursor*3);
            }
        }
        steamGeometry.attributes.position.needsUpdate=true;
        steamGeometry.setDrawRange(0,cursor);
    }
    function setVisible(visible) {
        cloud.visible=steam.visible=visible;
        if (visible) nextRefresh=-1;
    }
    function dispose() {
        scene.remove(cloud,steam);
        geometry.dispose();
        material.dispose();
        steamGeometry.dispose();
        steamMaterial.dispose();
    }
    return {update,setVisible,resize:height=>{steamMaterial.uniforms.height.value=height;},dispose};
}