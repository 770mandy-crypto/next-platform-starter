// The five characters from the artwork, built as jointed 3D puppets that walk,
// wave and sit.
import * as THREE from 'three';
import { add, bake, ball, beam, box, C, capsule, cyl, group, mat, paintedMat, star, TAU, textSprite, torus, V } from './kit';

export const HIP = 1.55;

const SPECS = {
    boy: { skin: '#e9ae80', hair: '#2b1a14', top: '#f7bd17', sleeve: '#f7bd17', forearm: '#e9ae80', pants: '#222c49', shin: '#222c49', shoe: C.red, stripe: C.red, print: 'ferris' },
    girl: { skin: '#eab084', hair: '#5a3018', top: '#6f3f97', sleeve: '#6f3f97', forearm: '#6f3f97', pants: '#3f5f8f', shin: '#3f5f8f', shoe: '#f4e6cd', stripe: C.gold, print: 'sun' },
    grandpa: { skin: '#e8a577', hair: '#e8e6e3', top: '#ee6425', sleeve: '#ee6425', forearm: '#e8a577', pants: '#b99a63', shin: '#e8a577', shoe: '#23527a', stripe: C.red, print: 'sun', wide: 1.18 },
    candy: { skin: '#8d5233', hair: '#1d1210', top: '#f3e3cf', sleeve: '#f3e3cf', forearm: '#8d5233', pants: '#4fae9b', shin: '#4fae9b', shoe: '#23527a', stripe: C.red, print: 'stripes' },
    worker: { skin: '#dc9a6c', hair: '#4a2c17', top: '#148c8f', sleeve: '#148c8f', forearm: '#dc9a6c', pants: '#232b52', shin: '#232b52', shoe: '#23406e', stripe: C.gold, print: 'vest', wide: 1.2 }
};

function shirt(look) {
    const spec = SPECS[look];
    return paintedMat(`shirt-${look}`, 512, 256, (ctx, w, h) => {
        ctx.fillStyle = spec.top;
        ctx.fillRect(0, 0, w, h);
        // u = 0 is the character's front.
        const front = (draw) => [0, w].forEach((x) => {
            ctx.save();
            ctx.translate(x, 0);
            draw();
            ctx.restore();
        });
        if (spec.print === 'stripes') {
            ctx.fillStyle = C.red;
            for (let y = 20; y < h; y += 42) ctx.fillRect(0, y, w, 18);
        } else if (spec.print === 'vest') {
            for (let x = 0; x < w; x += 32) {
                ctx.fillStyle = x % 64 ? '#f6dfb8' : '#e0574f';
                ctx.fillRect(x, 0, 32, h);
            }
            front(() => {
                ctx.fillStyle = spec.top;
                ctx.beginPath();
                ctx.moveTo(-48, 0);
                ctx.lineTo(48, 0);
                ctx.lineTo(0, 120);
                ctx.fill();
                ctx.fillStyle = C.gold;
                for (const y of [145, 180, 215]) ctx.fillRect(-7, y, 14, 14);
                ctx.font = '40px sans-serif';
                ctx.fillText('★', -70, 60);
                ctx.fillText('★', 36, 60);
            });
        } else {
            front(() => {
                ctx.fillStyle = C.gold;
                ctx.font = '34px sans-serif';
                for (const [x, y] of [[-80, 70], [56, 60], [-66, 210], [62, 190]]) ctx.fillText('★', x, y);
                if (spec.print === 'ferris') {
                    ctx.strokeStyle = C.deep;
                    ctx.lineWidth = 6;
                    ctx.beginPath();
                    ctx.arc(-14, 140, 46, 0, TAU);
                    for (let i = 0; i < 8; i++) {
                        ctx.moveTo(-14, 140);
                        ctx.lineTo(-14 + Math.cos((i / 8) * TAU) * 46, 140 + Math.sin((i / 8) * TAU) * 46);
                    }
                    ctx.stroke();
                    ctx.fillStyle = C.red;
                    ctx.fillRect(22, 150, 46, 60);
                    ctx.fillStyle = C.cream;
                    ctx.beginPath();
                    ctx.arc(45, 190, 16, Math.PI, 0);
                    ctx.fill();
                } else {
                    ctx.fillStyle = C.gold;
                    for (let i = 0; i < 11; i++) {
                        const a = Math.PI + (i / 10) * Math.PI;
                        ctx.beginPath();
                        ctx.moveTo(Math.cos(a - 0.12) * 40, 160 + Math.sin(a - 0.12) * 40);
                        ctx.lineTo(Math.cos(a) * 78, 160 + Math.sin(a) * 78);
                        ctx.lineTo(Math.cos(a + 0.12) * 40, 160 + Math.sin(a + 0.12) * 40);
                        ctx.fill();
                    }
                    ctx.fillStyle = C.cream;
                    ctx.beginPath();
                    ctx.arc(0, 160, 40, 0, TAU);
                    ctx.fill();
                    ctx.strokeStyle = C.red;
                    ctx.lineWidth = 6;
                    ctx.beginPath();
                    ctx.arc(0, 162, 22, 0.1 * Math.PI, 0.9 * Math.PI);
                    ctx.stroke();
                    ctx.fillStyle = C.navy;
                    ctx.fillRect(-16, 146, 9, 9);
                    ctx.fillRect(7, 146, 9, 9);
                    ctx.fillStyle = C.water;
                    ctx.fillRect(-90, 208, 180, 16);
                }
            });
        }
    });
}

function head(parent, look, spec) {
    const h = group(parent, 0, 1.72, 0);
    h.scale.setScalar(0.9);
    const skin = spec.skin;
    const brow = spec.hair === '#e8e6e3' ? '#d6d3d0' : spec.hair;
    const iris = look === 'grandpa' ? '#4a6f8a' : '#5a3216';
    ball(h, 0.62, skin, 0, 0.47, 0, 32).scale.set(0.98, 1.05, 0.95);
    ball(h, 0.34, skin, 0, 0.18, 0.2, 20).scale.set(1.15, 0.8, 1);
    for (const s of [-1, 1]) {
        ball(h, 0.14, skin, s * 0.6, 0.43, 0, 14).scale.set(0.55, 1, 0.8);
        ball(h, 0.075, '#c98d6a', s * 0.65, 0.43, 0.02, 8).scale.set(0.4, 1, 0.7);
        ball(h, 0.125, '#fdfaf5', s * 0.215, 0.53, 0.5, 18).scale.set(1.1, 0.95, 0.7);
        ball(h, 0.072, iris, s * 0.21, 0.525, 0.575, 14).scale.z = 0.55;
        ball(h, 0.037, '#140c08', s * 0.208, 0.525, 0.612, 10).scale.z = 0.5;
        ball(h, 0.018, mat('#ffffff', true), s * 0.19, 0.555, 0.632, 6);
        torus(h, 0.135, 0.022, '#3a2012', s * 0.215, 0.535, 0.565, 16, Math.PI * 0.82).rotation.z = Math.PI * 0.09;
        torus(h, 0.17, 0.028, brow, s * 0.23, 0.6, 0.56, 14, Math.PI * 0.62).rotation.z = Math.PI * 0.19;
        ball(h, 0.045, skin, s * 0.075, 0.33, 0.585, 10);
        ball(h, 0.09, '#dd8a72', s * 0.36, 0.34, 0.47, 12).scale.set(1, 0.6, 0.25);
    }
    beam(h, V(0, 0.54, 0.57), V(0, 0.37, 0.66), 0.042, skin, 10);
    ball(h, 0.07, skin, 0, 0.35, 0.645, 14);
    torus(h, 0.14, 0.026, '#a84a43', 0, 0.245, 0.555, 18, Math.PI * 0.8).rotation.z = Math.PI * 1.1;
    torus(h, 0.13, 0.034, '#c2635a', 0, 0.215, 0.545, 18, Math.PI * 0.7).rotation.z = Math.PI * 1.15;
    box(h, 0.17, 0.035, 0.03, '#ffffff', 0, 0.2, 0.555);
    const tuft = (x, y, z, r, c = spec.hair) => ball(h, r, c, x, y, z, 10);
    // Separate curls break up the outline of the hair.
    const curl = (x, y, z, r, i, c = spec.hair) => torus(h, r, r * 0.36, c, x, y, z, 10, Math.PI * 1.6).rotation.set(i * 1.7, i * 2.9, i);
    // A cap of hair over the top and back of the head.
    add(h, new THREE.SphereGeometry(0.7, 18, 10, 0, TAU, 0, Math.PI * 0.42), spec.hair, 0, 0.47, -0.04).rotation.x = -0.35;
    ball(h, 0.6, spec.hair, 0, 0.42, -0.18);

    if (look === 'boy') {
        for (let i = 0; i < 46; i++) {
            const a = i * 2.4;
            const up = 0.35 + (i % 7) * 0.12;
            const x = Math.sin(a) * Math.cos(up) * 0.66;
            const y = 0.57 + Math.sin(up) * 0.62;
            const z = Math.cos(a) * Math.cos(up) * 0.6 - 0.1;
            tuft(x, y, z, 0.13 + (i % 3) * 0.025);
            curl(x * 1.14, y + 0.07, z * 1.08, 0.11, i);
        }
    } else if (look === 'girl') {
        for (const s of [-1, 1]) {
            for (let i = 0; i < 7; i++) tuft(s * (0.55 + (i % 2) * 0.07), 0.15 - i * 0.2, 0.12 + i * 0.045, 0.2 - i * 0.012);
            for (const t of [-1, 1]) ball(h, 0.13, C.red, s * 0.58 + t * 0.13, -1.22, 0.42).scale.set(1.2, 0.8, 0.6);
        }
        add(h, new THREE.SphereGeometry(0.73, 18, 8, 0, TAU, 0, Math.PI * 0.34), C.navy, 0, 0.54, 0);
        box(h, 0.7, 0.07, 0.45, C.red, 0, 0.93, 0.68).rotation.x = -0.12;
        ball(h, 0.2, C.cream, 0, 1.06, 0.55).scale.z = 0.5;
        star(h, 0.2, -0.66, 0.92, 0.2).rotation.y = -Math.PI / 2;
    } else if (look === 'candy') {
        for (let i = 0; i < 44; i++) {
            const a = i * 2.4;
            const t = (i % 9) / 8 - 0.5;
            tuft(Math.sin(a) * 0.45, 1.35 + t * 0.6, -0.4 + Math.cos(a) * 0.4, 0.17);
            curl(Math.sin(a) * 0.6, 1.35 + t * 0.75, -0.4 + Math.cos(a) * 0.52, 0.11, i);
        }
        for (const s of [-1, 1]) {
            const loop = ball(h, 0.3, C.coral, s * 0.3, 1.14, 0.22);
            loop.scale.set(1.2, 0.65, 0.4);
            loop.rotation.z = s * 0.4;
            for (let i = 0; i < 4; i++) tuft(s * 0.6, 0.7 - i * 0.17, 0.25, 0.09);
            star(h, 0.1, s * 0.68, 0.2, 0.05);
        }
        star(h, 0.14, 0, 1.14, 0.36);
    } else if (look === 'grandpa') {
        for (let i = 0; i < 26; i++) {
            const a = (i / 25) * Math.PI - Math.PI / 2;
            const row = i % 2;
            tuft(Math.sin(a) * (0.52 - row * 0.12), 0.08 - row * 0.2 - Math.cos(a) * 0.12, Math.cos(a) * 0.42 + 0.1, 0.2, '#f4f1ec');
        }
        for (const s of [-1, 1]) capsule(h, 0.09, 0.32, '#ffffff', s * 0.2, 0.25, 0.68).rotation.z = s * 1.2;
        cyl(h, 1.05, 1.08, 0.08, '#e9b85a', 0, 0.98, 0, 24);
        cyl(h, 0.52, 0.66, 0.46, '#e9b85a', 0, 1.22, 0, 20);
        cyl(h, 0.63, 0.67, 0.14, C.navy, 0, 1.07, 0, 20);
        star(h, 0.18, 0, 1.12, 0.69);
    } else if (look === 'worker') {
        for (const s of [-1, 1]) {
            capsule(h, 0.085, 0.3, spec.hair, s * 0.2, 0.25, 0.66).rotation.z = s * 1.25;
            torus(h, 0.09, 0.04, spec.hair, s * 0.42, 0.33, 0.6, 10, Math.PI * 1.4);
        }
        cyl(h, 0.75, 0.66, 0.34, C.navy, 0, 1.08, -0.03, 24);
        torus(h, 0.74, 0.04, C.red, 0, 1.25, -0.03, 28).rotation.x = Math.PI / 2;
        box(h, 0.7, 0.07, 0.34, '#10182e', 0, 0.94, 0.68).rotation.x = 0.18;
        torus(h, 0.68, 0.035, C.gold, 0, 0.96, -0.02, 28).rotation.x = Math.PI / 2;
        torus(h, 0.14, 0.055, C.gold, 0, 1.12, 0.73, 14, Math.PI * 1.3).rotation.z = 0.9;
        for (const s of [-1, 1]) star(h, 0.09, s * 0.32, 1.1, 0.68);
    }
    return h;
}

function accessories(look, { body, hips, leftHand, rightHand, leftForearm }) {
    const backpack = (color, trim) => {
        const pack = group(body, 0, 0.78, -0.72);
        capsule(pack, 0.38, 0.45, color, 0, 0, 0).scale.set(1.25, 1, 0.85);
        box(pack, 0.7, 0.4, 0.2, trim, 0, -0.22, -0.32);
        star(pack, 0.17, 0, 0.18, -0.36);
        for (const s of [-1, 1]) box(body, 0.14, 1.15, 0.1, color, s * 0.33, 0.85, 0.5);
        return pack;
    };
    if (look === 'boy') {
        const bag = group(body, -0.68, 0.12, 0.25);
        capsule(bag, 0.27, 0.3, C.teal, 0, 0, 0).rotation.z = Math.PI / 2;
        for (let i = 0; i < 5; i++) box(bag, 0.1, 0.3, 0.06, i % 2 ? C.cream : C.red, -0.2 + i * 0.1, -0.05, 0.27);
        star(bag, 0.12, 0, 0.19, 0.3);
        torus(bag, 0.14, 0.035, C.gold, 0.25, -0.36, 0.25, 12);
        box(body, 0.16, 1.75, 0.08, C.teal, -0.05, 0.75, 0.56).rotation.z = -0.72;
        cyl(leftForearm, 0.19, 0.19, 0.22, C.red, 0, -0.55, 0);
        box(leftForearm, 0.18, 0.16, 0.06, mat('#ffe27a', true), 0, -0.55, 0.2);
    }
    if (look === 'girl') {
        backpack(C.teal, C.cream);
        const balloon = group(rightHand, 0, 0, 0);
        cyl(balloon, 0.015, 0.015, 2.6, C.gold, 0, 1.3, 0, 4);
        star(balloon, 0.85, 0, 3.2, 0, C.gold);
        star(balloon, 0.62, 0, 3.2, 0.13, C.red);
        star(balloon, 0.62, 0, 3.2, -0.13, C.teal);
        star(balloon, 0.26, 0, 3.2, 0.22);
    }
    if (look === 'grandpa') {
        const pack = backpack(C.deep, C.teal);
        for (const s of [-0.2, 0.2]) cyl(pack, 0.14, 0.14, 0.75, C.cream, s, 0.72, -0.05).rotation.z = -s * 0.5;
        cyl(pack, 0.15, 0.15, 0.6, C.water, -0.55, -0.05, -0.1);
        box(body, 0.55, 0.36, 0.24, '#b9c2cc', 0.02, 0.55, 0.68);
        box(body, 0.57, 0.2, 0.26, C.navy, 0.02, 0.5, 0.68);
        cyl(body, 0.15, 0.15, 0.18, '#111827', 0.1, 0.54, 0.86).rotation.x = Math.PI / 2;
        for (const s of [-1, 1]) box(body, 0.07, 0.85, 0.05, '#111827', s * 0.25, 1.08, 0.57).rotation.z = s * 0.22;
    }
    if (look === 'candy') {
        backpack(C.navy, C.red);
        box(body, 0.92, 0.62, 0.1, '#4fae9b', 0, 0.55, 0.55);
        star(body, 0.18, 0, 0.55, 0.62, C.cream);
        for (const s of [-1, 1]) {
            box(body, 0.12, 0.75, 0.08, '#4fae9b', s * 0.33, 1.15, 0.55);
            ball(body, 0.07, C.gold, s * 0.33, 0.82, 0.63);
        }
        cyl(rightHand, 0.035, 0.035, 0.9, '#fff1f2', 0, 0.45, 0);
        for (const [x, y, z, r] of [[0, 1.15, 0, 0.42], [0.24, 0.98, 0.1, 0.27], [-0.25, 1.05, -0.08, 0.28], [0.02, 1.45, 0.02, 0.3]]) ball(rightHand, r, '#ffaecb', x, y, z);
    }
    if (look === 'worker') {
        cyl(hips, 0.57, 0.57, 0.17, '#111827', 0, 0.1, 0, 20).scale.z = 0.78;
        box(hips, 0.26, 0.2, 0.06, C.gold, 0, 0.1, 0.46);
        box(hips, 0.3, 0.52, 0.2, '#16294f', -0.58, -0.22, 0.18);
        cyl(hips, 0.03, 0.03, 0.3, '#111827', -0.64, 0.14, 0.18, 5);
        star(hips, 0.1, -0.58, -0.3, 0.3);
        box(hips, 0.4, 0.7, 0.1, C.coral, 0.45, -0.3, 0.42).rotation.z = 0.06;
        box(hips, 0.42, 0.1, 0.12, C.gold, 0.47, -0.62, 0.42);
        star(hips, 0.1, 0.45, -0.28, 0.5);
    }
}

function build(look) {
    const spec = SPECS[look];
    const wide = spec.wide ?? 1;
    const rig = new THREE.Group();
    const hips = group(rig, 0, HIP, 0);
    cyl(hips, 0.45 * wide, 0.4 * wide, 0.42, spec.pants, 0, -0.02, 0, 16).scale.z = 0.8;

    const legs = [-1, 1].map((s) => {
        const thigh = group(hips, s * 0.25 * wide, -0.1, 0);
        cyl(thigh, 0.235 * wide, 0.175 * wide, 0.74, spec.pants, 0, -0.35, 0, 16);
        box(thigh, 0.12, 0.3, 0.27, spec.pants, s * 0.19 * wide, -0.4, 0);
        star(thigh, 0.085, s * 0.26 * wide, -0.4, 0).rotation.y = Math.PI / 2;
        box(thigh, 0.05, 0.6, 0.12, spec.stripe, s * 0.23 * wide, -0.34, 0);
        const shin = group(thigh, 0, -0.72, 0);
        cyl(shin, look === 'grandpa' ? 0.165 : 0.18, look === 'grandpa' ? 0.11 : 0.15, 0.62, spec.shin, 0, -0.3, 0, 16);
        if (look !== 'grandpa') torus(shin, 0.16, 0.045, look === 'girl' ? '#8fa7c6' : spec.shin, 0, -0.5, 0, 18).rotation.x = Math.PI / 2;
        for (let k = 0; k < 3; k++) box(shin, 0.22, 0.025, 0.035, C.white, 0, -0.45 - k * 0.022, 0.2 + k * 0.08);
        if (look === 'grandpa') {
            cyl(shin, 0.18, 0.17, 0.26, C.white, 0, -0.45, 0);
            cyl(shin, 0.19, 0.19, 0.06, C.red, 0, -0.38, 0);
        }
        const shoe = capsule(shin, 0.19, 0.28, spec.shoe, 0, -0.6, 0.13);
        shoe.rotation.x = Math.PI / 2;
        box(shin, 0.4, 0.09, 0.68, C.white, 0, -0.74, 0.13);
        box(shin, 0.18, 0.06, 0.22, look === 'boy' ? C.white : C.gold, 0, -0.42, 0.24);
        star(shin, 0.11, s * 0.2, -0.6, 0.12).rotation.y = Math.PI / 2;
        return { thigh, shin };
    });

    const body = group(hips, 0, 0.1, 0);
    // The torso is a lathe so the painted print wraps around it.
    const profile = [[0.01, 0], [0.47, 0.02], [0.46, 0.45], [0.54, 1.0], [0.5, 1.3], [0.28, 1.5], [0.01, 1.54]].map(([r, y]) => new THREE.Vector2(r, y));
    const torso = add(body, new THREE.LatheGeometry(profile, 24), shirt(look));
    torso.scale.set(wide, 1, 0.78 * wide);
    cyl(body, 0.19, 0.21, 0.3, spec.skin, 0, 1.58, 0);
    if (look === 'boy') {
        ball(body, 0.42, spec.top, 0, 1.38, -0.3).scale.set(1.2, 0.8, 0.8);
        for (const s of [-1, 1]) cyl(body, 0.025, 0.025, 0.5, C.white, s * 0.14, 1.1, 0.47, 5);
    }

    const arms = [-1, 1].map((s) => {
        const upper = group(body, s * 0.62 * wide, 1.22, 0);
        ball(upper, 0.2, spec.sleeve, 0, 0, 0);
        cyl(upper, 0.18 * wide, 0.14 * wide, 0.62, spec.sleeve, 0, -0.31, 0, 16);
        ball(upper, 0.14 * wide, spec.sleeve, 0, -0.62, 0, 14);
        torus(upper, 0.155 * wide, 0.028, spec.top, 0, -0.52, 0, 16).rotation.x = Math.PI / 2;
        if (look === 'boy') box(upper, 0.06, 0.55, 0.14, C.red, s * 0.16, -0.3, 0);
        const fore = group(upper, 0, -0.62, 0);
        cyl(fore, 0.13 * wide, 0.085 * wide, 0.56, spec.forearm, 0, -0.28, 0, 16);
        torus(fore, 0.095 * wide, 0.03, spec.forearm, 0, -0.52, 0, 14).rotation.x = Math.PI / 2;
        const hand = group(fore, 0, -0.62, 0);
        ball(hand, 0.13, spec.skin, 0, 0.02, 0, 14).scale.set(0.8, 1.1, 1);
        for (let k = 0; k < 4; k++) capsule(hand, 0.031, 0.13, spec.skin, 0, -0.16 + Math.abs(k - 1.5) * 0.012, -0.09 + k * 0.062);
        capsule(hand, 0.038, 0.09, spec.skin, -s * 0.09, -0.02, 0.1).rotation.x = -0.6;
        return { upper, fore, hand, s };
    });

    const headGroup = head(body, look, spec);
    accessories(look, { body, hips, leftHand: arms[0].hand, rightHand: arms[1].hand, leftForearm: arms[0].fore });
    bake(rig, true, true);
    return { rig, hips, body, head: headGroup, legs, arms };
}

export function snack(id) {
    const g = new THREE.Group();
    if (id === 'burger') {
        ball(g, 0.3, '#d9902f', 0, 0.28, 0).scale.y = 0.6;
        cyl(g, 0.33, 0.33, 0.09, '#5fae3a', 0, 0.16, 0);
        cyl(g, 0.3, 0.3, 0.1, '#6b3a1e', 0, 0.08, 0);
        cyl(g, 0.3, 0.26, 0.12, '#d9902f', 0, -0.03, 0);
    } else if (id === 'fries') {
        box(g, 0.34, 0.34, 0.22, C.red, 0, 0.1, 0);
        for (let i = 0; i < 6; i++) box(g, 0.05, 0.34, 0.05, '#ffd34d', -0.13 + i * 0.052, 0.4, (i % 2) * 0.06 - 0.03);
    } else if (id === 'icecream') {
        add(g, new THREE.ConeGeometry(0.19, 0.5, 10), '#d9a35a', 0, 0, 0).rotation.x = Math.PI;
        ball(g, 0.23, '#ffb7cd', 0, 0.34, 0);
        ball(g, 0.18, C.cream, 0, 0.62, 0);
    } else if (id === 'candy') {
        cyl(g, 0.025, 0.025, 0.5, C.white, 0, 0.15, 0, 6);
        torus(g, 0.16, 0.09, C.red, 0, 0.55, 0, 16);
    } else {
        cyl(g, 0.2, 0.15, 0.46, id === 'coffee' ? C.white : C.red, 0, 0.18, 0);
        cyl(g, 0.21, 0.21, 0.06, id === 'coffee' ? '#6b3a1e' : C.white, 0, 0.43, 0);
        if (id === 'coffee') cyl(g, 0.19, 0.18, 0.16, '#a9713f', 0, 0.18, 0);
        else cyl(g, 0.025, 0.025, 0.4, C.white, 0.05, 0.6, 0, 6);
    }
    return bake(g, false);
}

const disc = new THREE.CircleGeometry(0.85, 20);
const shade = new THREE.MeshBasicMaterial({ color: '#2a1d14', transparent: true, opacity: 0.22, depthWrite: false });

// A character standing on its feet at the group's origin, facing +z.
export function makePerson(look, name) {
    const g = new THREE.Group();
    const holder = group(g);
    const contact = add(g, disc, shade, 0, 0.06, 0);
    contact.rotation.x = -Math.PI / 2;
    contact.userData.keep = true;
    const templates = {};
    let parts = null;
    let current = null;
    let sitting = false;
    // Something bought at a shop, carried in the left hand.
    let item = null;
    let held = null;
    const hold = (next = null) => {
        if (next === item) return;
        item = next;
        held?.removeFromParent();
        held = next ? snack(next) : null;
        if (held) parts.arms[0].hand.add(held);
    };
    const setLook = (next) => {
        if (next === current) return;
        current = next;
        if (parts) holder.remove(parts.rig);
        parts = templates[next] ?? (templates[next] = build(next));
        holder.add(parts.rig);
        if (held) parts.arms[0].hand.add(held);
    };
    setLook(look);
    if (name) {
        const label = textSprite(name, { size: 0.55 });
        label.position.y = 5.2;
        g.add(label);
    }

    // One pose function for standing, walking, waving and sitting.
    g.userData.animate = (t, { moving = false, wave = false, excited = false } = {}) => {
        const { rig, hips, body, head: h, legs, arms } = parts;
        const stride = t * 7.5;
        rig.position.y = sitting ? -HIP + 0.3 : 0;
        hips.position.y = HIP + (moving && !sitting ? Math.abs(Math.sin(stride)) * 0.1 : 0);
        body.rotation.x = moving && !sitting ? 0.07 : 0;
        body.scale.y = 1 + Math.sin(t * 2.2) * 0.008;
        h.rotation.y = moving || sitting ? 0 : Math.sin(t * 0.7) * 0.45;
        legs.forEach(({ thigh, shin }, i) => {
            const swing = Math.sin(stride + i * Math.PI);
            thigh.rotation.x = sitting ? -1.45 : moving ? -swing * 0.6 : 0;
            shin.rotation.x = sitting ? 1.4 : moving ? Math.max(0, Math.cos(stride + i * Math.PI)) * 0.9 : 0;
        });
        arms.forEach(({ upper, fore, hand, s }, i) => {
            const holds = (i === 1 && (current === 'girl' || current === 'candy')) || (i === 0 && item !== null);
            upper.rotation.set(0, 0, s * 0.12);
            fore.rotation.set(-0.15, 0, 0);
            if (excited && !holds) {
                upper.rotation.z = s * (2.5 + Math.sin(t * 9 + i) * 0.2);
            } else if (holds) {
                upper.rotation.x = -0.35;
                fore.rotation.x = -1.2;
            } else if (wave && i === 0) {
                upper.rotation.z = -2.4;
                fore.rotation.z = Math.sin(t * 9) * 0.5;
            } else if (sitting) {
                upper.rotation.x = -0.6;
                fore.rotation.x = -0.9;
            } else if (moving) {
                upper.rotation.x = Math.sin(stride + i * Math.PI) * 0.55;
                fore.rotation.x = -0.35;
            }
            // Whatever is held stays upright.
            hand.rotation.x = holds ? -upper.rotation.x - fore.rotation.x : 0;
        });
    };
    g.userData.setLook = setLook;
    g.userData.hold = hold;
    g.userData.sit = (value) => {
        sitting = value;
        contact.visible = !value;
    };
    g.userData.animate(0);
    return g;
}
