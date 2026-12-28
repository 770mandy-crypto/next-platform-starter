// The rider on their own two feet: walking, jumping and taking a fall.
import * as THREE from 'three';
import { CHARACTERS, makeRider } from './characters';
import { v } from './lowpoly';

export function makeWalker(scene) {
    const root = new THREE.Group();
    const body = new THREE.Group(); // tips over about the feet
    root.add(body);
    scene.add(root);
    let who;
    let person;

    function dress(id) {
        if (id === who) return;
        who = id;
        if (person) {
            person.group.removeFromParent();
            person.group.traverse((o) => o.geometry?.dispose());
        }
        person = makeRider(CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0]);
        body.add(person.group);
    }

    // stride 0 stands still, 1 is a walk, up to 1.6 running.
    function step(phase, stride, air) {
        const swing = Math.sin(phase);
        const bob = Math.abs(Math.cos(phase)) * 0.035 * stride;
        const hip = v(0, 0.93 + bob, 0);
        person.pose({
            hip,
            chest: v(0, 1.38 + bob, -0.05 * stride),
            grip: (s) => v(s * (0.27 + (air ? 0.12 : 0)), 0.83 + bob + (air ? 0.5 : Math.abs(swing) * 0.06 * stride), swing * s * 0.3 * stride - 0.02),
            feet: (s) => v(s * 0.11, air ? 0.22 : Math.max(0, Math.cos(phase) * s) * 0.16 * Math.min(1, stride), air ? s * 0.12 : -swing * s * 0.34 * stride)
        });
    }

    return {
        show(on) {
            root.visible = on;
        },
        walk(walker, rider) {
            dress(rider);
            root.visible = true;
            root.position.set(walker.x, 0.04 + walker.height, -walker.y);
            root.rotation.y = -walker.heading;
            body.rotation.set(0, 0, 0);
            body.position.y = 0;
            step(walker.phase, Math.min(1.6, Math.abs(walker.speed) / 2.4), walker.height > 0.05);
        },
        // Thrown off the back, lies a moment, then gets up.
        fall(bike, rider) {
            dress(rider);
            root.visible = true;
            const t = bike.crash.t;
            const down = Math.min(1, t / 0.55);
            const up = t > 1.7 ? Math.min(1, (t - 1.7) / 0.9) : 0;
            const back = 0.4 + Math.min(1, t / 0.7) * 0.9;
            root.position.set(bike.x - Math.sin(bike.heading) * back, 0.04 + Math.sin(Math.min(1, t / 0.55) * Math.PI) * 0.5, -(bike.y - Math.cos(bike.heading) * back));
            root.rotation.y = -bike.heading;
            body.rotation.set(1.5 * down * (1 - up * up * (3 - 2 * up)), 0, 0);
            body.position.y = 0.16 * down * (1 - up);
            step(t * 14, up >= 1 ? 0 : 0.5 * (1 - down) + 0.15, t < 0.55);
        }
    };
}
