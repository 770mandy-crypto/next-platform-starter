// Gold sparkles drifting down over the page, drawn with three.js on a
// transparent canvas that ignores the pointer. Kept light for phones: few
// particles, a capped pixel ratio, and nothing drawn while the tab is hidden.
// Returns a function that stops the animation and frees the GPU resources.

import * as THREE from 'three';

function glowTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const g = canvas.getContext('2d');
    const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.25, 'rgba(255,236,190,0.85)');
    gradient.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(canvas);
}

export function startSparkles(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    camera.position.z = 10;

    const count = window.innerWidth < 700 ? 70 : 150;
    const positions = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
        positions[i * 3] = (Math.random() - 0.5) * 24;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 8;
        speed[i] = 0.25 + Math.random() * 0.45;
        phase[i] = Math.random() * Math.PI * 2;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const texture = glowTexture();
    const material = new THREE.PointsMaterial({
        size: 0.32,
        map: texture,
        color: '#f3d38a',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geometry, material);
    scene.add(points);

    function resize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);

    let frame = 0;
    let last = performance.now();
    function animate(now) {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const t = now / 1000;
        for (let i = 0; i < count; i += 1) {
            const y = i * 3 + 1;
            positions[y] -= speed[i] * dt;
            positions[i * 3] += Math.sin(t * 0.6 + phase[i]) * 0.004;
            if (positions[y] < -7) positions[y] = 7;
        }
        geometry.attributes.position.needsUpdate = true;
        // A slight turn with the scroll gives depth while scrolling.
        points.rotation.y = window.scrollY * 0.00025;
        material.opacity = 0.7 + Math.sin(t * 1.3) * 0.15;
        renderer.render(scene, camera);
        frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);

    return () => {
        cancelAnimationFrame(frame);
        window.removeEventListener('resize', resize);
        geometry.dispose();
        material.dispose();
        texture.dispose();
        renderer.dispose();
    };
}
