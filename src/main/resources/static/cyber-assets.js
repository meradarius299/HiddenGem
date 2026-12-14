import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const MODEL_FILES = {
    stall: "lantern-stall.glb", botanical: "botanical-atelier.glb",
    cafe: "cafe-terrace.glb", cargo: "harbor-cargo.glb",
    terminal: "neon-terminal.glb", courtyard: "courtyard-fountain.glb"
};

export function createAssetLibrary(T) {
    const loader = new GLTFLoader();
    const templates = new Map(), pending = new Map(), converted = new WeakMap();
    const owned = new Set(), textures = new Set();
    const root = new URL("./assets/models/",import.meta.url);
    const gradient = new T.DataTexture(new Uint8Array([62,115,188,255].flatMap(v=>[v,v,v,255])),4,1,T.RGBAFormat);
    gradient.minFilter = gradient.magFilter = T.NearestFilter;
    gradient.generateMipmaps = false;
    gradient.needsUpdate = true;
    owned.add(gradient);
    let disposed = false;

    function stylize(source) {
        if (converted.has(source)) return converted.get(source);
        const material = new T.MeshToonMaterial({
            color:source.color || new T.Color(0xffffff), map:source.map || null, gradientMap:gradient,
            vertexColors:source.vertexColors, side:source.side, transparent:source.transparent,
            opacity:source.opacity, alphaTest:source.alphaTest, depthWrite:source.depthWrite,
            emissive:source.emissive || new T.Color(0), emissiveMap:source.emissiveMap || null,
            emissiveIntensity:source.emissiveIntensity ?? 1
        });
        material.userData.cyberGlow = material.emissive.getHex()!==0 &&
            Math.max(material.emissive.r,material.emissive.g,material.emissive.b)*material.emissiveIntensity>.65;
        converted.set(source,material);
        owned.add(material);
        return material;
    }

    function release(resources) {
        const bitmaps = new Set();
        for (const resource of resources) {
            if (resource.isTexture && typeof resource.image?.close==="function") bitmaps.add(resource.image);
            resource.dispose();
        }
        bitmaps.forEach(image=>image.close());
    }

    function register(key,gltf) {
        const model=gltf.scene;
        const sources=new Set(), sourceTextures=new Set();
        model.traverse(object=>{
            if (!object.isMesh) return;
            sources.add(object.geometry);
            for (const material of [].concat(object.material)) {
                sources.add(material);
                for (const value of Object.values(material)) if (value?.isTexture) sourceTextures.add(value);
            }
        });
        const baked=new Set();
        try {
            if (disposed) return null;
            model.updateMatrixWorld(true);
            const bounds=new T.Box3().setFromObject(model);
            const size=bounds.getSize(new T.Vector3()), center=bounds.getCenter(new T.Vector3());
            if (![size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>.001)) throw Error("Empty model "+key);
            const shift=new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z);
            const sets=new Map(), parts=[];
            model.traverse(object=>{
                if (!object.isMesh || object.isSkinnedMesh || !object.geometry) return;
                const geometry=object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
                baked.add(geometry);
                if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
                geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(shift,object.matrixWorld));
                const material=Array.isArray(object.material) ? object.material.map(stylize) : stylize(object.material);
                for (const mat of [].concat(material)) {
                    if(mat.map) textures.add(mat.map);
                    if(mat.emissiveMap) textures.add(mat.emissiveMap);
                }
                if (Array.isArray(material) || material.transparent) {
                    parts.push({geometry,material});
                    return;
                }
                const id=material.id+"/"+Object.keys(geometry.attributes).sort().join(",");
                if(!sets.has(id)) sets.set(id,{material,geometries:[]});
                sets.get(id).geometries.push(geometry);
            });
            for (const {material,geometries} of sets.values()) {
                const merged=geometries.length>1 ? mergeGeometries(geometries) : null;
                if (merged) {
                    baked.add(merged);
                    parts.push({geometry:merged,material});
                } else {
                    geometries.forEach(geometry=>parts.push({geometry,material}));
                }
            }
            if (!parts.length) throw Error("No supported static mesh in "+key);
            for (const {geometry} of parts) {
                baked.delete(geometry);
                owned.add(geometry);
            }
            templates.set(key,{size,parts});
            return key;
        } finally {
            release(sources);
            release(baked);
            release([...sourceTextures].filter(texture=>!textures.has(texture)));
        }
    }

    function load(key) {
        if (disposed || !Object.hasOwn(MODEL_FILES,key)) return Promise.resolve(null);
        if (!pending.has(key)) {
            const request=loader.loadAsync(new URL(MODEL_FILES[key],root).href).then(gltf=>register(key,gltf))
                .catch(error=>{ if (!disposed) console.warn("Cyber Hunt: model fallback for "+key,error); return null; });
            pending.set(key,request);
        }
        return pending.get(key);
    }
    function preload() { return Promise.all(Object.keys(MODEL_FILES).map(load)); }

    function createBatch() {
        const items=new Map(), dummy=new T.Object3D();
        function place(key,x,y,z,w,d,h,yaw=0) {
            const model=templates.get(key);
            if (!model) return false;
            const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
            const width=model.size.x*c+model.size.z*s, depth=model.size.x*s+model.size.z*c;
            const scale=Math.min(w/width,d/depth,h/model.size.y);
            if (!Number.isFinite(scale)||scale<=0) return false;
            dummy.position.set(x,y,z);
            dummy.rotation.set(0,yaw,0);
            dummy.scale.setScalar(scale);
            dummy.updateMatrix();
            if (!items.has(key)) items.set(key,[]);
            items.get(key).push(dummy.matrix.clone());
            return true;
        }
        function flush(group,shadows=true) {
            for (const [key,placements] of items) {
                for (const {geometry,material} of templates.get(key).parts) {
                    const mesh=new T.InstancedMesh(geometry,material,placements.length);
                    placements.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
                    mesh.computeBoundingSphere();
                    mesh.userData.cyberGlow=!Array.isArray(material) && material.userData.cyberGlow;
                    mesh.castShadow=shadows && !mesh.userData.cyberGlow;
                    mesh.receiveShadow=shadows;
                    mesh.userData.cyberAssetShared=true;
                    group.add(mesh);
                }
            }
        }
        return {place,flush};
    }
    function dispose() {
        if(disposed) return;
        disposed=true;
        templates.clear();
        pending.clear();
        release(owned);
        release(textures);
        owned.clear();
        textures.clear();
    }
    return {preload,load,createBatch,dispose,has:key=>templates.has(key),get count(){return templates.size;}};
}