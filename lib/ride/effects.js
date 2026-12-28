// The camera's finish: bloom around bright things, shafts of light from a low
// sun, and a colour grade with a soft vignette.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

// Saturation, contrast, shadow and highlight tints, vignette and grain.
export const LOOKS = {
    day: { bloom: [0.16, 0.35, 1.05], sat: 1.1, contrast: 1.05, shadow: [0.0, 0.0, 0.025], light: [1.02, 1.0, 0.97], vignette: 0.22, grain: 0, shafts: 0.22 },
    evening: { bloom: [0.42, 0.5, 0.82], sat: 1.14, contrast: 1.08, shadow: [0.012, 0.0, 0.04], light: [1.07, 0.99, 0.92], vignette: 0.32, grain: 0.012, shafts: 0.55 },
    night: { bloom: [0.55, 0.5, 0.78], sat: 1.18, contrast: 1.1, shadow: [0.0, 0.012, 0.035], light: [1.05, 0.98, 1.04], vignette: 0.42, grain: 0.02, shafts: 0 }
};

const GRADE = {
    uniforms: {
        tDiffuse: { value: null }, sat: { value: 1 }, contrast: { value: 1 }, shadow: { value: new THREE.Vector3() }, light: { value: new THREE.Vector3(1, 1, 1) },
        vignette: { value: 0.3 }, grain: { value: 0 }, time: { value: 0 }, sun: { value: new THREE.Vector2(0.5, 0.8) }, shafts: { value: 0 }, taps: { value: 1 }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, contrast, vignette, grain, time, shafts, taps; uniform vec3 shadow, light; uniform vec2 sun; varying vec2 vUv;
        void main(){
            vec3 c = texture2D(tDiffuse, vUv).rgb;
            if (shafts > 0.0 && taps > 0.5) {
                // March toward the sun, gathering what shines between the buildings.
                vec2 step = (sun - vUv) / 24.0; vec2 p = vUv; float glow = 0.0; float fade = 1.0;
                for (int i = 0; i < 24; i++) {
                    p += step;
                    vec3 s = texture2D(tDiffuse, p).rgb;
                    glow += max(0.0, dot(s, vec3(0.33)) - 0.66) * fade;
                    fade *= 0.93;
                }
                float near = 1.0 - smoothstep(0.1, 1.1, distance(vUv, sun));
                c += vec3(1.0, 0.82, 0.55) * glow * near * shafts * 0.22;
            }
            float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
            c = mix(vec3(l), c, sat);
            c = (c - 0.5) * contrast + 0.5;
            c += shadow * (1.0 - smoothstep(0.0, 0.55, l));
            c *= mix(vec3(1.0), light, smoothstep(0.35, 0.95, l));
            c *= 1.0 - vignette * smoothstep(0.45, 0.95, distance(vUv, vec2(0.5)) * 1.2);
            c += (fract(sin(dot(vUv * 913.0 + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * grain;
            gl_FragColor = vec4(c, 1.0);
        }`
};

export function makeEffects(renderer, scene, camera, { lowPower = false } = {}) {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lowPower ? 2 : 4 });
    const composer = new EffectComposer(renderer, target);
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.2, 0.4, 1);
    const grade = new ShaderPass(GRADE);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.addPass(grade);
    grade.uniforms.taps.value = lowPower ? 0 : 1;
    const projected = new THREE.Vector3();
    let look = LOOKS.day;

    return {
        set(name) {
            look = LOOKS[name];
            [bloom.strength, bloom.radius, bloom.threshold] = look.bloom;
            const u = grade.uniforms;
            u.sat.value = look.sat;
            u.contrast.value = look.contrast;
            u.shadow.value.fromArray(look.shadow);
            u.light.value.fromArray(look.light);
            u.vignette.value = look.vignette;
            u.grain.value = look.grain;
        },
        // For a device that cannot keep up: no bloom and no shafts.
        lighten() {
            bloom.enabled = false;
            grade.uniforms.taps.value = 0;
        },
        resize(w, h) {
            composer.setPixelRatio(renderer.getPixelRatio());
            composer.setSize(w, h);
        },
        render(time, sunDir) {
            // Where the sun sits on screen; no shafts with it behind the camera.
            camera.getWorldDirection(projected);
            const facing = projected.x * sunDir.x + projected.z * sunDir.z;
            projected.copy(sunDir).normalize().multiplyScalar(1000).add(camera.position).project(camera);
            grade.uniforms.sun.value.set(projected.x * 0.5 + 0.5, projected.y * 0.5 + 0.5);
            grade.uniforms.shafts.value = facing > 0 ? look.shafts * Math.min(1, facing * 2) : 0;
            grade.uniforms.time.value = time % 10;
            composer.render();
        },
        dispose() {
            bloom.dispose();
            composer.dispose();
        }
    };
}
