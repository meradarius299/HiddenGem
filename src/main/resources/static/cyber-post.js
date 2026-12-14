import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

export function createPost(T, renderer, scene, camera, quality, theme, glowLayer) {
    const mask = new EffectComposer(renderer);
    mask.renderToScreen = false;
    mask.setPixelRatio(quality.pixelRatio * quality.bloomResolution);
    const maskScene = new RenderPass(scene,camera);
    const bloom = new UnrealBloomPass(new T.Vector2(1,1),theme.bloomStrength,theme.bloomRadius,theme.bloomThreshold);
    mask.addPass(maskScene);
    mask.addPass(bloom);

    const main = new EffectComposer(renderer);
    const base = new RenderPass(scene,camera);
    const grade = new ShaderPass({
        uniforms: {
            tDiffuse: {value:null},
            tBloom: {value:null},
            vignette: {value:theme.vignette},
            saturation: {value:theme.saturation}
        },
        vertexShader: `
            varying vec2 coord;
            void main() {
                coord=uv;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }
        `,
        fragmentShader: `
            varying vec2 coord;
            uniform sampler2D tDiffuse,tBloom;
            uniform float vignette,saturation;
            void main() {
                vec3 rgb=texture2D(tDiffuse,coord).rgb+texture2D(tBloom,coord).rgb;
                float luma=dot(rgb,vec3(.2126,.7152,.0722));
                rgb=mix(vec3(luma),rgb,saturation);
                rgb*=mix(vec3(.91,.97,1.10),vec3(1.05,1.,.96),smoothstep(.05,.70,luma));
                vec2 p=(coord-.5)*vec2(1.22,1.);
                rgb*=1.-vignette*smoothstep(.15,.80,length(p));
                gl_FragColor=vec4(max(rgb,0.),1.);
            }
        `
    });
    const output = new OutputPass();
    main.addPass(base);
    main.addPass(grade);
    main.addPass(output);
    grade.uniforms.tBloom.value = bloom.renderTargetsHorizontal[0].texture;

    const background = new T.Color(0);
    const occluders = [T.FrontSide,T.BackSide,T.DoubleSide].map(side => new T.MeshBasicMaterial({
        color:0,side,fog:false,toneMapped:false
    }));
    const saved = [];
    function render(dt) {
        const previousBackground = scene.background;
        const shadowEnabled = renderer.shadowMap.enabled;
        const previousTone = renderer.toneMapping;
        try {
            scene.background = background;
            renderer.shadowMap.enabled = false;
            renderer.toneMapping = T.NoToneMapping;
            scene.traverseVisible(obj => {
                if (!obj.material || obj.layers.isEnabled(glowLayer)) return;
                saved.push([obj,obj.material]);
                if (!obj.isMesh || obj.material.transparent || obj.material.depthWrite === false) {
                    obj.visible = false;
                } else {
                    obj.material = Array.isArray(obj.material)
                        ? obj.material.map(m=>occluders[m.side])
                        : occluders[obj.material.side];
                }
            });
            mask.render(dt);
        } finally {
            for (const [obj,material] of saved) {
                obj.visible=true;
                obj.material=material;
            }
            saved.length=0;
            scene.background=previousBackground;
            renderer.shadowMap.enabled=shadowEnabled;
            renderer.toneMapping=previousTone;
        }
        main.render(dt);
    }
    function resize(w,h) {
        main.setSize(w,h);
        mask.setSize(w,h);
    }
    function dispose() {
        main.dispose();
        mask.dispose();
        base.dispose();
        maskScene.dispose();
        grade.dispose();
        output.dispose();
        bloom.dispose();
        occluders.forEach(material=>material.dispose());
    }
    return {render,resize,dispose};
}