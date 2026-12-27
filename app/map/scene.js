// A three.js scene drawn inside the map, so buildings and hills hide what is behind them.
import maplibregl from 'maplibre-gl';
import * as THREE from 'three';

export function makeSceneLayer() {
    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const sky = new THREE.HemisphereLight('#ffffff', '#59606e', 1.5);
    scene.add(sky);
    const sun = new THREE.DirectionalLight('#fff4d6', 1.4);
    sun.position.set(-40, -30, 80);
    scene.add(sun);
    let renderer;
    let map;
    let origin = { lngLat: [35.2343, 31.7767], elevation: 0 };

    return {
        id: 'game',
        type: 'custom',
        renderingMode: '3d',
        scene,
        setNight(night) {
            sky.intensity = night ? 0.55 : 1.5;
            sun.intensity = night ? 0.25 : 1.4;
            sun.color.set(night ? '#8fb4ff' : '#fff4d6');
        },
        /** Objects are positioned in meters east, north and up from this point. */
        setOrigin(lngLat, elevation) {
            origin = { lngLat, elevation };
        },
        onAdd(owner, gl) {
            map = owner;
            renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
            renderer.autoClear = false;
        },
        render(gl, { defaultProjectionData }) {
            const at = maplibregl.MercatorCoordinate.fromLngLat(origin.lngLat, origin.elevation);
            const unit = at.meterInMercatorCoordinateUnits();
            camera.projectionMatrix
                .fromArray(defaultProjectionData.mainMatrix)
                .multiply(new THREE.Matrix4().makeTranslation(at.x, at.y, at.z).scale(new THREE.Vector3(unit, -unit, unit)));
            renderer.resetState();
            renderer.render(scene, camera);
        },
        onRemove() {
            scene.traverse((object) => object.geometry?.dispose());
            renderer.dispose();
        }
    };
}
