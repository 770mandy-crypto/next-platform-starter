// All surfaces are painted here on canvases: no image files, no borrowed art.
import * as THREE from 'three';

export function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')];
}

export function texture(c, { repeat = true, color = true } = {}) {
    const t = new THREE.CanvasTexture(c);
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
}

function speckle(g, w, h, random, count, alpha) {
    for (let i = 0; i < count; i += 1) {
        const v = random() < 0.5 ? 0 : 255;
        g.fillStyle = `rgba(${v},${v},${v},${random() * alpha})`;
        g.fillRect(random() * w, random() * h, 1 + random() * 2, 1 + random() * 2);
    }
}

// One tile is 4 bays by 4 floors. Returns the daytime paint and the night glow.
export function facade(style, seed) {
    const random = rng(seed);
    const [c, g] = canvas(512, 512);
    const [e, ge] = canvas(512, 512);
    ge.fillStyle = '#000';
    ge.fillRect(0, 0, 512, 512);
    g.fillStyle = style.wall;
    g.fillRect(0, 0, 512, 512);
    if (style.brick) {
        for (let y = 0; y < 512; y += 8) {
            for (let x = (y / 8) % 2 ? -10 : 0; x < 512; x += 20) {
                g.fillStyle = `rgba(${random() < 0.5 ? '0,0,0' : '255,225,200'},${random() * 0.16})`;
                g.fillRect(x + 1, y + 1, 18, 6);
            }
        }
    }
    speckle(g, 512, 512, random, 5000, 0.08);
    const [mx, top, bottom] = style.window;
    for (let row = 0; row < 4; row += 1) {
        for (let col = 0; col < 4; col += 1) {
            const x = col * 128 + mx;
            const y = row * 128 + top;
            const w = 128 - mx * 2;
            const h = 128 - top - bottom;
            g.fillStyle = 'rgba(0,0,0,0.35)';
            g.fillRect(x - 5, y - 5, w + 10, h + 9);
            const sky = g.createLinearGradient(x, y, x + w * 0.4, y + h);
            sky.addColorStop(0, random() < 0.5 ? '#8fa9c2' : '#5d7690');
            sky.addColorStop(0.55, '#2c3a49');
            sky.addColorStop(1, '#1a222c');
            g.fillStyle = sky;
            g.fillRect(x, y, w, h);
            if (random() < 0.4) {
                g.fillStyle = random() < 0.5 ? 'rgba(226,218,196,0.85)' : 'rgba(180,190,196,0.7)';
                g.fillRect(x, y, w, h * (0.15 + random() * 0.45));
            }
            g.strokeStyle = style.frame;
            g.lineWidth = 4;
            g.strokeRect(x, y, w, h);
            g.fillStyle = style.frame;
            g.fillRect(x, y + h * 0.48, w, 4);
            g.fillRect(x + w / 2 - 2, y, 4, h);
            g.fillStyle = 'rgba(255,255,255,0.28)';
            g.fillRect(x - 7, y + h + 3, w + 14, 6); // sill
            g.fillStyle = 'rgba(0,0,0,0.25)';
            g.fillRect(x - 7, y + h + 9, w + 14, 5);
            if (style.brick) {
                // Carved stone lintel with a keystone, and now and then a window box.
                g.fillStyle = '#efd9bb';
                g.beginPath();
                g.moveTo(x - 9, y - 3);
                g.quadraticCurveTo(x + w / 2, y - 24, x + w + 9, y - 3);
                g.lineTo(x + w + 9, y - 13);
                g.quadraticCurveTo(x + w / 2, y - 34, x - 9, y - 13);
                g.fill();
                g.fillRect(x + w / 2 - 6, y - 27, 12, 20);
                if (random() < 0.3) {
                    g.fillStyle = '#7a4a26';
                    g.fillRect(x - 3, y + h - 3, w + 6, 11);
                    const petal = random() < 0.5 ? '#f46fae' : '#ffd21f';
                    for (let k = 0; k < 22; k += 1) {
                        g.fillStyle = k % 3 ? '#4f9a2c' : petal;
                        g.beginPath();
                        g.arc(x + random() * w, y + h - 7 + random() * 7, 3 + random() * 3, 0, Math.PI * 2);
                        g.fill();
                    }
                }
            }
            if (random() < 0.07) {
                g.fillStyle = '#9aa0a3';
                g.fillRect(x + w * 0.2, y + h - 22, w * 0.6, 22); // air conditioner
            }
            if (random() < 0.45) {
                ge.fillStyle = random() < 0.75 ? '#ffc873' : '#bcd8ff';
                ge.globalAlpha = 0.45 + random() * 0.55;
                ge.fillRect(x, y, w, h);
                ge.globalAlpha = 1;
                ge.fillStyle = '#000';
                ge.fillRect(x, y + h * 0.48, w, 4);
                ge.fillRect(x + w / 2 - 2, y, 4, h);
            }
        }
    }
    return { map: texture(c), glow: texture(e) };
}

export const FACADES = [
    { wall: '#b4492f', frame: '#e9e2d3', window: [34, 26, 26], brick: true },
    { wall: '#d99257', frame: '#2f2a26', window: [30, 24, 26], brick: true },
    { wall: '#e6c9a0', frame: '#54493c', window: [30, 22, 24] },
    { wall: '#a9a3b4', frame: '#23272b', window: [18, 18, 20] },
    { wall: '#8e4a36', frame: '#d8cfc0', window: [38, 24, 28], brick: true },
    { wall: '#4f77a8', frame: '#aebdca', window: [5, 8, 18] },
    { wall: '#f0dccb', frame: '#3b4248', window: [22, 30, 20] },
    { wall: '#e6e2d8', frame: '#55585c', window: [28, 24, 24] }
];

export const PALE = 7; // index of the neutral facade

export const SHOPS = [
    ['מאפיית שקד', '#2f5d46'], ['BLUE HERON BOOKS', '#1f3a5f'], ['פיצה של מרקו', '#8c2f22'], ['KOVA COFFEE', '#3b2a20'],
    ['פרחי ענבל', '#6b3154'], ['CORNER DELI 24', '#a8741a'], ['תקליטי לילה', '#222831'], ['MAPLE HARDWARE', '#4d5a2a'],
    ['מספרת אבי', '#155e63'], ['JUNIPER DINER', '#7a1f3d'], ['NOODLE POST', '#b13b1e'], ['LAUNDRY LANE', '#2c5d8f']
];

// Ground floor: one strip holding every shop, each 1/12 of its width (8 m).
export function storefronts() {
    const random = rng(99);
    const [c, g] = canvas(3072, 256);
    const [e, ge] = canvas(3072, 256);
    ge.fillStyle = '#000';
    ge.fillRect(0, 0, 3072, 256);
    SHOPS.forEach(([name, colour], i) => {
        const x = i * 256;
        g.fillStyle = '#4a4440';
        g.fillRect(x, 0, 256, 256);
        g.fillStyle = colour;
        g.fillRect(x + 6, 14, 244, 52);
        g.fillStyle = '#f7f1e1';
        g.font = 'bold 25px Heebo, Arial, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(name, x + 128, 41, 230);
        for (let k = 0; k < 13; k += 1) {
            g.fillStyle = k % 2 ? colour : '#e8e0cc';
            g.fillRect(x + 6 + k * 18.8, 68, 18.8, 24);
        }
        const glass = g.createLinearGradient(0, 96, 0, 240);
        glass.addColorStop(0, '#53616b');
        glass.addColorStop(1, '#1b2126');
        g.fillStyle = glass;
        g.fillRect(x + 12, 98, 150, 134);
        g.fillRect(x + 178, 98, 66, 158);
        // Shelves and goods behind the glass, in the warm tones of a shop.
        for (let shelf = 0; shelf < 3; shelf += 1) {
            const y = 148 + shelf * 30;
            g.fillStyle = 'rgba(190,160,120,0.55)';
            g.fillRect(x + 16, y + 18, 142, 3);
            for (let k = x + 20; k < x + 150; k += 11 + random() * 8) {
                const h = 7 + random() * 11;
                g.fillStyle = `hsla(${20 + random() * 40},${20 + random() * 35}%,${35 + random() * 35}%,0.7)`;
                g.fillRect(k, y + 18 - h, 6 + random() * 6, h);
            }
        }
        g.strokeStyle = '#111';
        g.lineWidth = 5;
        g.strokeRect(x + 12, 98, 150, 134);
        g.strokeRect(x + 178, 98, 66, 158);
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.beginPath();
        g.moveTo(x + 30, 100);
        g.lineTo(x + 70, 100);
        g.lineTo(x + 30, 200);
        g.lineTo(x + 14, 200);
        g.fill();
        ge.fillStyle = '#c99655';
        ge.fillRect(x + 14, 100, 146, 130);
        ge.fillRect(x + 180, 100, 62, 154);
        ge.fillStyle = '#ffe9b0';
        ge.font = g.font;
        ge.textAlign = 'center';
        ge.textBaseline = 'middle';
        ge.fillText(name, x + 128, 41, 230);
    });
    return { map: texture(c), glow: texture(e) };
}

export function ground(base, seed, { slabs = 0, cracks = 0 } = {}) {
    const random = rng(seed);
    const [c, g] = canvas(512, 512);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i += 1) {
        const x = random() * 512;
        const y = random() * 512;
        const r = 20 + random() * 70;
        const blot = g.createRadialGradient(x, y, 0, x, y, r);
        const v = random() < 0.5 ? 0 : 255;
        blot.addColorStop(0, `rgba(${v},${v},${v},0.06)`);
        blot.addColorStop(1, `rgba(${v},${v},${v},0)`);
        g.fillStyle = blot;
        g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    speckle(g, 512, 512, random, 16000, 0.16);
    g.strokeStyle = 'rgba(0,0,0,0.17)';
    if (slabs) {
        g.lineWidth = 2;
        for (let p = 0; p <= 512; p += 512 / slabs) {
            g.strokeRect(p, -2, 0.1, 516);
            g.strokeRect(-2, p, 516, 0.1);
        }
    }
    g.lineWidth = 1.5;
    for (let i = 0; i < cracks; i += 1) {
        let x = random() * 512;
        let y = random() * 512;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 8; k += 1) g.lineTo((x += random() * 40 - 20), (y += random() * 40 - 10));
        g.stroke();
    }
    return texture(c);
}
