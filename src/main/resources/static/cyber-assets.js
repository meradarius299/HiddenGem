import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MODEL_FILES = {
    stall: 'lantern-stall.glb', botanical: 'botanical-atelier.glb',
    cafe: 'cafe-terrace.glb', cargo: 'harbor-cargo.glb',
    terminal: 'neon-terminal.glb', courtyard: 'courtyard-fountain.glb'
};
export function createAssetLibrary(T) {
    const loader = new GLTFLoader(), templates = new Map(), pending = new Map();
    const root = new URL('./assets/models/', import.meta.url);
    const gradient = new T.DataTexture(new Uint8Array([105,155,210,255]),4,1,T.RedFormat);
    gradient.minFilter = gradient.magFilter = T.NearestFilter;
    gradient.generateMipmaps = false; gradient.needsUpdate = true;
    // Preserve painted vertex colors, textures and glowing surfaces, but use
    // the same discrete shading ramp as the original city.
    const converted = new WeakMap();
    function stylize(source) {
        if (converted.has(source)) return converted.get(source);
        const m = new T.MeshToonMaterial({
            color: source.color?.clone() || new T.Color(0xffffff),
            map: source.map || null, gradientMap: gradient,
            vertexColors: !!source.vertexColors, side: source.side,
            transparent: source.transparent, opacity: source.opacity,
            alphaTest: source.alphaTest, depthWrite: source.depthWrite,
            emissive: source.emissive?.clone() || new T.Color(0),
            emissiveMap: source.emissiveMap || null,
            emissiveIntensity: source.emissiveIntensity ?? 1
        });
        converted.set(source,m); return m;
    }
    function register(key, gltf) {
        const model = gltf.scene;
        model.updateMatrixWorld(true);
        const bounds = new T.Box3().setFromObject(model);
        const size = bounds.getSize(new T.Vector3()), center = bounds.getCenter(new T.Vector3());
        if (![size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>.001)) throw Error('Empty model '+key);
        const shift = new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z);
        const parts = [];
        model.traverse(o=>{
            if (!o.isMesh || o.isSkinnedMesh || !o.geometry) return;
            if (!o.geometry.getAttribute("normal")) o.geometry.computeVertexNormals();
            const material = Array.isArray(o.material) ? o.material.map(stylize) : stylize(o.material);
            parts.push({geometry:o.geometry,material,matrix:new T.Matrix4().multiplyMatrices(shift,o.matrixWorld)});
        });
        if (!parts.length) throw Error('No supported static mesh in '+key);
        templates.set(key,{size,parts});
        return key;
    }
    function load(key) {
        if (pending.has(key)) return pending.get(key);
        const file=MODEL_FILES[key];
        if (!file) return Promise.resolve(null);
        const request=loader.loadAsync(new URL(file,root).href)
            .then(gltf=>register(key,gltf))
            .catch(error=>{console.warn('Cyber Hunt: model fallback for '+key,error);return null;});
        pending.set(key,request); return request;
    }
    function preload() { return Promise.all(Object.keys(MODEL_FILES).map(load)); }
    function createBatch() {
        const items = new Map();
        const dummy = new T.Object3D();
        // Fit using a uniform scale (no stretching) within reserved collision bounds.
        function place(key,x,y,z,w,d,h,yaw=0) {
            const model=templates.get(key);
            if (!model) return false;
            const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
            const width=model.size.x*c+model.size.z*s, depth=model.size.x*s+model.size.z*c;
            const scale=Math.min(w/width,d/depth,h/model.size.y);
            if (!Number.isFinite(scale)||scale<=0) return false;
            dummy.position.set(x,y,z); dummy.rotation.set(0,yaw,0);
            dummy.scale.setScalar(scale); dummy.updateMatrix();
            if (!items.has(key)) items.set(key,[]);
            items.get(key).push(dummy.matrix.clone()); return true;
        }
        function flush(group) {
            for (const [key,placements] of items) {
                const model=templates.get(key);
                for(const part of model.parts) {
                    const mesh=new T.InstancedMesh(part.geometry,part.material,placements.length);
                    const matrix=new T.Matrix4();
                    placements.forEach((p,i)=>mesh.setMatrixAt(i,matrix.multiplyMatrices(p,part.matrix)));
                    mesh.instanceMatrix.needsUpdate=true; mesh.computeBoundingSphere();
                    mesh.castShadow=true; mesh.receiveShadow=true;
                    // Cache owns the geometry. Chunk disposal must not free it.
                    mesh.userData.cyberAssetShared=true;
                    group.add(mesh);
                }
            }
        }
        return {place,flush};
    }
    return {preload,load,createBatch,has:key=>templates.has(key),get count(){return templates.size;}};
}