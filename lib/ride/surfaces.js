// Physically based detail: normal and roughness maps worked out from the painted
// canvases, so bricks, joints, cracks and scratches catch the light.
import * as THREE from 'three';

// Darker paint reads as deeper: a Sobel slope of the brightness gives the normal.
export function normalsFrom(source, strength = 2) {
    const image = source.image;
    const w = image.width;
    const h = image.height;
    const pixels = image.getContext('2d').getImageData(0, 0, w, h).data;
    const height = new Float32Array(w * h);
    for (let i = 0; i < w * h; i += 1) height[i] = (pixels[i * 4] * 0.3 + pixels[i * 4 + 1] * 0.59 + pixels[i * 4 + 2] * 0.11) / 255;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const g = out.getContext('2d');
    const data = g.createImageData(w, h);
    const at = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];
    for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
            const nx = (at(x - 1, y) - at(x + 1, y)) * strength;
            const ny = (at(x, y + 1) - at(x, y - 1)) * strength;
            const len = Math.hypot(nx, ny, 1);
            data.data.set([(nx / len) * 127 + 128, (ny / len) * 127 + 128, (1 / len) * 127 + 128, 255], (y * w + x) * 4);
        }
    }
    g.putImageData(data, 0, 0);
    const map = new THREE.CanvasTexture(out);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.copy(source.repeat);
    map.anisotropy = 4;
    return map;
}

// Rain stains, rust runs and scratches painted over a wall.
export function weather(source, random) {
    const g = source.image.getContext('2d');
    const { width, height } = source.image;
    for (let i = 0; i < 26; i += 1) {
        const x = random() * width;
        const y = random() * height;
        const run = 20 + random() * 80;
        const stain = g.createLinearGradient(0, y, 0, y + run);
        const rust = random() < 0.35;
        stain.addColorStop(0, rust ? 'rgba(150,70,20,0.3)' : 'rgba(30,20,30,0.2)');
        stain.addColorStop(1, 'rgba(60,40,30,0)');
        g.fillStyle = stain;
        g.fillRect(x, y, 2 + random() * (rust ? 3 : 9), run);
    }
    g.lineWidth = 1;
    for (let i = 0; i < 60; i += 1) {
        const x = random() * width;
        const y = random() * height;
        g.strokeStyle = random() < 0.5 ? 'rgba(255,240,220,0.3)' : 'rgba(20,10,10,0.3)';
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + random() * 16 - 8, y + random() * 6 - 3);
        g.stroke();
    }
    source.needsUpdate = true;
}
