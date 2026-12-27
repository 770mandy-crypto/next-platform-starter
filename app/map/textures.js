// Facade and roof pictures, painted in code. One facade tile is one window bay by one floor.
import * as THREE from 'three';
import { hash } from '../../lib/map-scenery';

function canvas(width, height, draw) {
    const element = document.createElement('canvas');
    element.width = width;
    element.height = height;
    draw(element.getContext('2d'), width, height);
    return element;
}

function texture(element) {
    const map = new THREE.CanvasTexture(element);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
}

const fill = (g, color, x, y, w, h) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
};

/** Small light and dark flecks, so walls do not look like plastic. */
function grain(g, width, height, amount) {
    for (let i = 0; i < amount; i++) {
        fill(g, hash(i, 1) > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)', hash(i, 2) * width, hash(i, 3) * height, 2, 2);
    }
}

const WINDOWS = {
    stone: { x: 36, y: 26, w: 56, h: 74 },
    white: { x: 24, y: 30, w: 80, h: 62 },
    sand: { x: 32, y: 30, w: 64, h: 66 },
    glass: { x: 4, y: 6, w: 120, h: 108 }
};

function facade(style) {
    return canvas(128, 128, (g, w, h) => {
        const pane = WINDOWS[style];
        const sky = g.createLinearGradient(0, pane.y, 0, pane.y + pane.h);
        sky.addColorStop(0, '#9cc3e6');
        sky.addColorStop(1, '#233a55');

        if (style === 'stone') {
            fill(g, '#d9c7a0', 0, 0, w, h);
            // Courses of cut stone, each a little different.
            for (let row = 0; row < 8; row++) {
                for (let x = -(row % 2) * 16; x < w; x += 32) {
                    const tone = hash(row, (x + 32) % w);
                    fill(g, `hsl(40 ${34 + tone * 14}% ${66 + tone * 14}%)`, x + 1, row * 16 + 1, 30, 14);
                }
            }
            fill(g, '#efe4c6', pane.x - 6, pane.y - 4, pane.w + 12, pane.h + 10);
        } else if (style === 'white') {
            fill(g, '#eeeae2', 0, 0, w, h);
            fill(g, '#cfc9bd', 0, h - 8, w, 8);
        } else if (style === 'sand') {
            fill(g, '#dcbd92', 0, 0, w, h);
            fill(g, '#c4a276', 0, h - 6, w, 6);
        } else fill(g, '#7b8da3', 0, 0, w, h);
        grain(g, w, h, style === 'glass' ? 60 : 500);

        g.fillStyle = sky;
        if (style === 'stone') {
            g.beginPath();
            g.moveTo(pane.x, pane.y + pane.h);
            g.lineTo(pane.x, pane.y + 24);
            g.arc(pane.x + pane.w / 2, pane.y + 24, pane.w / 2, Math.PI, 0);
            g.lineTo(pane.x + pane.w, pane.y + pane.h);
            g.fill();
        } else g.fillRect(pane.x, pane.y, pane.w, pane.h);
        fill(g, style === 'glass' ? '#c7d2de' : '#4b5563', w / 2 - 2, pane.y + 4, 4, pane.h - 4);
        fill(g, '#e5e7eb', pane.x - 4, pane.y + pane.h, pane.w + 8, 5);

        // A shutter box, and on the coast a balcony rail.
        if (style === 'white' || style === 'sand') fill(g, '#b8b2a6', pane.x - 3, pane.y - 9, pane.w + 6, 10);
        if (style === 'white') {
            fill(g, '#94a3b8', 8, 76, 112, 5);
            for (let x = 12; x < 120; x += 12) fill(g, '#94a3b8', x, 78, 3, 34);
            fill(g, '#d6d0c4', 6, 112, 116, 8);
        }
    });
}

/** At night some windows are lit: black everywhere else. */
function lights(style) {
    return canvas(256, 256, (g) => {
        fill(g, '#000000', 0, 0, 256, 256);
        const pane = WINDOWS[style];
        for (const [i, j] of [[0, 0], [1, 1]]) {
            fill(g, i ? '#ffd27a' : '#fff0c2', i * 128 + pane.x + 4, j * 128 + pane.y + 20, pane.w - 8, pane.h - 28);
        }
    });
}

/** The ground floor in town: shop windows under striped awnings. */
function shopfront() {
    return canvas(512, 128, (g) => {
        ['#b91c1c', '#1d4ed8', '#047857', '#b45309'].forEach((color, i) => {
            const x = i * 128;
            fill(g, '#8b8175', x, 0, 128, 128);
            fill(g, '#1f2a37', x + 8, 40, 76, 76);
            fill(g, 'rgba(255,233,170,0.45)', x + 14, 48, 64, 60);
            fill(g, '#3b2a1e', x + 92, 48, 28, 80);
            for (let s = 0; s < 8; s++) fill(g, s % 2 ? '#f8fafc' : color, x + s * 16, 14, 16, 26);
        });
    });
}

function roof(kind) {
    return canvas(128, 128, (g) => {
        if (kind === 'tiles') {
            fill(g, '#a4442c', 0, 0, 128, 128);
            for (let y = 0; y < 128; y += 16) {
                fill(g, '#7c2f1d', 0, y, 128, 3);
                for (let x = (y / 16) % 2 ? 0 : 8; x < 128; x += 16) fill(g, '#c05a3a', x, y + 3, 9, 13);
            }
        } else {
            fill(g, '#a39d90', 0, 0, 128, 128);
            grain(g, 128, 128, 900);
        }
    });
}

export function makeMaterials() {
    const standard = (options) => new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, ...options });
    const walls = {};
    for (const style of Object.keys(WINDOWS)) {
        const night = texture(lights(style));
        night.repeat.set(0.5, 0.5);
        walls[style] = standard({
            map: texture(facade(style)),
            emissive: '#ffffff',
            emissiveMap: night,
            emissiveIntensity: 0,
            ...(style === 'glass' && { roughness: 0.25, metalness: 0.5 })
        });
    }
    const shops = texture(shopfront());
    walls.shops = standard({ map: shops, emissive: '#ffffff', emissiveMap: shops, emissiveIntensity: 0 });
    return { ...walls, flat: standard({ map: texture(roof('flat')) }), tiles: standard({ map: texture(roof('tiles')) }) };
}
