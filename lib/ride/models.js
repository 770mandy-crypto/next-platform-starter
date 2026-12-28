// The models built in Blender (scripts/blender/assets.py), as plain geometries
// by name. If the file cannot be read the game draws its own simpler shapes.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export async function loadModels(url = '/ride/models.glb') {
    try {
        const gltf = await new GLTFLoader().loadAsync(url);
        const found = {};
        gltf.scene.traverse((o) => {
            if (!o.isMesh) return;
            o.geometry.computeVertexNormals();
            found[o.name] = o.geometry;
        });
        return found;
    } catch (error) {
        console.warn('models', error);
        return {};
    }
}
