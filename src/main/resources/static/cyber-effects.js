export function createAtmosphere(T, scene, reducedMotion=false) {
    const count=140, radius=36;
    const positions=new Float32Array(count*3), seeds=new Float32Array(count);
    const random=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};
    for(let i=0;i<count;i++) {
        positions[i*3]=(random(i*3)-.5)*radius*2;
        positions[i*3+1]=1+random(i*3+1)*9;
        positions[i*3+2]=(random(i*3+2)-.5)*radius*2;
        seeds[i]=random(i+800);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    geo.setAttribute('seed',new T.BufferAttribute(seeds,1));
    const mat=new T.ShaderMaterial({
        uniforms:{time:{value:0},center:{value:new T.Vector3()},pixelRatio:{value:Math.min(window.devicePixelRatio||1,1.6)}},
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
        vertexShader:`uniform float time,pixelRatio; uniform vec3 center; attribute float seed; varying float vAlpha; varying float vSeed;
        void main(){
          vec3 p=position; p.x+=sin(time*.24+seed*19.0)*2.; p.z+=cos(time*.20+seed*21.0)*2.;
          p.y+=sin(time*.45+seed*18.0)*.55;
          p.xz=mod(p.xz-center.xz+36.,72.)-36.+center.xz;
          float edge=1.-smoothstep(22.,35.,length(p.xz-center.xz));
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(35./max(1.,-mv.z),1.,4.)*pixelRatio;
          vAlpha=edge*(.16+.30*pow(.5+.5*sin(time*.8+seed*29.),2.)); vSeed=seed;
        }`,
        fragmentShader:`varying float vAlpha,vSeed; void main(){float d=length(gl_PointCoord-.5);float a=1.-smoothstep(.08,.5,d);vec3 c=mix(vec3(.39,.92,.79),vec3(1.,.70,.47),step(.48,vSeed)); gl_FragColor=vec4(c,a*vAlpha);}`
    });
    const points=new T.Points(geo,mat);points.frustumCulled=false;
    points.visible=!reducedMotion;scene.add(points);
    return {update(time,position){if(!reducedMotion){mat.uniforms.time.value=time;mat.uniforms.center.value.copy(position);}},setVisible(v){points.visible=v&&!reducedMotion;},dispose(){scene.remove(points);geo.dispose();mat.dispose();}};
}