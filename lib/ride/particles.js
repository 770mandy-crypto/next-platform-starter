// Particles moved entirely on the graphics chip: drifting leaves and motes around
// the rider, and a burst of sparks and dust for a fall.
import * as THREE from 'three';
import { rng } from './textures';

const BOX = 40; // metres of air around the camera that hold particles

export function makeParticles(scene, { few = false } = {}) {
    const random = rng(12);
    const count = few ? 350 : 800;
    const geometry = new THREE.BufferGeometry();
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < seeds.length; i += 1) seeds[i] = random();
    geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    const air = new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 }, centre: { value: new THREE.Vector3() }, night: { value: 0 }, scale: { value: 600 } },
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float time, night, scale; uniform vec3 centre; varying vec3 tint; varying float spin, leaf;
            void main(){
                leaf = step(0.86, position.x);
                vec3 p = position * vec3(${BOX}.0, 9.0, ${BOX}.0);
                p.x += time * (0.5 + position.y) + sin(time * 0.7 + position.z * 30.0) * 0.8;
                p.y -= time * (leaf > 0.5 ? 0.55 : 0.08) * (0.5 + position.x);
                p.x = mod(p.x - centre.x + ${BOX / 2}.0, ${BOX}.0) + centre.x - ${BOX / 2}.0;
                p.z = mod(p.z - centre.z + ${BOX / 2}.0, ${BOX}.0) + centre.z - ${BOX / 2}.0;
                p.y = mod(p.y, 9.0) + 0.1;
                vec3 autumn = mix(vec3(0.95, 0.32, 0.05), vec3(1.0, 0.68, 0.05), position.z);
                tint = leaf > 0.5 ? autumn * (1.0 - night * 0.55) : mix(vec3(1.0, 0.93, 0.75), vec3(0.55, 0.75, 1.0), night);
                spin = time * (1.0 + position.z * 3.0) + position.y * 20.0;
                vec4 mv = viewMatrix * vec4(p, 1.0);
                gl_PointSize = min(22.0, (leaf > 0.5 ? 0.13 : 0.028) * scale / max(1.0, -mv.z));
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `varying vec3 tint; varying float spin, leaf;
            void main(){
                vec2 q = gl_PointCoord - 0.5;
                q = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * q;
                float d = leaf > 0.5 ? abs(q.x) * (1.9 + abs(sin(spin * 1.7))) + abs(q.y) : length(q);
                if (d > 0.48) discard;
                gl_FragColor = vec4(tint, leaf > 0.5 ? 0.95 : 0.4);
                #include <colorspace_fragment>
            }`
    });
    const drift = new THREE.Points(geometry, air);
    drift.frustumCulled = false;
    scene.add(drift);

    const sparks = 160;
    const burst = new THREE.BufferGeometry();
    const dirs = new Float32Array(sparks * 3);
    for (let i = 0; i < sparks; i += 1) {
        const a = random() * Math.PI * 2;
        const up = random();
        const speed = 1.5 + random() * 4;
        dirs.set([Math.cos(a) * speed, up * 4.5, Math.sin(a) * speed], i * 3);
    }
    burst.setAttribute('position', new THREE.BufferAttribute(dirs, 3));
    const fire = new THREE.ShaderMaterial({
        uniforms: { age: { value: 9 }, origin: { value: new THREE.Vector3() }, scale: air.uniforms.scale },
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float age, scale; uniform vec3 origin; varying float hot, dust;
            void main(){
                dust = step(0.5, fract(position.x * 7.31));
                vec3 p = origin + position * age * (dust > 0.5 ? 0.35 : 1.0);
                p.y -= age * age * (dust > 0.5 ? 0.4 : 5.0);
                p.y = max(p.y, 0.08);
                hot = clamp(1.0 - age / 1.3, 0.0, 1.0);
                vec4 mv = viewMatrix * vec4(p, 1.0);
                gl_PointSize = min(60.0, (dust > 0.5 ? 0.25 + age * 0.5 : 0.07) * scale / max(1.0, -mv.z));
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `varying float hot, dust;
            void main(){
                float d = length(gl_PointCoord - 0.5);
                if (d > 0.5 || hot <= 0.0) discard;
                vec3 c = dust > 0.5 ? vec3(0.45, 0.4, 0.36) : mix(vec3(1.0, 0.25, 0.02), vec3(1.0, 0.85, 0.4), hot) * 3.0;
                gl_FragColor = vec4(c, (dust > 0.5 ? 0.35 * (1.0 - d * 2.0) : 1.0) * hot);
                #include <colorspace_fragment>
            }`
    });
    const flash = new THREE.Points(burst, fire);
    flash.frustumCulled = false;
    flash.visible = false;
    scene.add(flash);

    return {
        update(dt, time, camera, night, pixelHeight) {
            air.uniforms.time.value = time;
            air.uniforms.night.value = night;
            air.uniforms.scale.value = pixelHeight * 0.75;
            camera.getWorldDirection(air.uniforms.centre.value).multiplyScalar(14).add(camera.position);
            fire.uniforms.age.value += dt;
            flash.visible = fire.uniforms.age.value < 1.3;
        },
        burst(x, y, z) {
            fire.uniforms.origin.value.set(x, y, z);
            fire.uniforms.age.value = 0;
        }
    };
}
