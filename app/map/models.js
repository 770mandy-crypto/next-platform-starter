// Low-poly 3D models built in code, in meters: x to the right, y forward, z up.
import * as THREE from 'three';

const materials = new Map();
function paint(color, glow = false) {
    const key = `${color}-${glow}`;
    if (!materials.has(key)) {
        materials.set(
            key,
            glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.2 })
        );
    }
    return materials.get(key);
}

function add(parent, geometry, color, [x, y, z], glow) {
    const mesh = new THREE.Mesh(geometry, paint(color, glow));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
}

const box = (parent, size, color, at, glow) => add(parent, new THREE.BoxGeometry(...size), color, at, glow);

/** A wheel that rolls when its group turns around x. */
function wheel(parent, radius, width, at) {
    const group = new THREE.Group();
    group.position.set(...at);
    add(group, new THREE.CylinderGeometry(radius, radius, width, 16), '#111318', [0, 0, 0]).rotation.z = Math.PI / 2;
    // Spokes, so that the spinning shows.
    box(group, [width + 0.02, radius * 1.4, 0.07], '#cbd5e1', [0, 0, 0]);
    box(group, [width + 0.02, 0.07, radius * 1.4], '#cbd5e1', [0, 0, 0]);
    parent.add(group);
    return group;
}

/** A soft dark spot that grounds the model. */
function shadow(parent, width, length) {
    const mesh = new THREE.Mesh(
        new THREE.CircleGeometry(0.5, 24),
        new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false })
    );
    mesh.scale.set(width, length, 1);
    mesh.position.z = 0.04;
    parent.add(mesh);
}

// Models are a little larger than life, so they read well from the camera behind them.
export function makeCar(type, color) {
    const car = new THREE.Group();
    car.scale.setScalar(1.35);
    const body = new THREE.Group();
    const sport = type === 'sport';
    const jeep = type === 'jeep';
    const height = jeep ? 0.85 : sport ? 0.45 : 0.6;
    const floor = jeep ? 0.55 : sport ? 0.25 : 0.35;
    const radius = jeep ? 0.45 : 0.34;
    const deck = floor + height;

    box(body, [1.85, 4.4, height], color, [0, 0, floor + height / 2]);
    const cabin = jeep ? [1.75, 2.5, 0.75] : sport ? [1.6, 1.7, 0.45] : [1.65, 2.2, 0.62];
    const cabinY = jeep ? -0.6 : -0.3;
    box(body, cabin, '#1e3a5f', [0, cabinY, deck + cabin[2] / 2]);
    box(body, [cabin[0] + 0.04, cabin[1] * 0.8, 0.1], color, [0, cabinY, deck + cabin[2] + 0.05]);
    if (sport) box(body, [1.8, 0.3, 0.08], '#111318', [0, -2.1, deck + 0.3]);
    for (const side of [-0.6, 0.6]) box(body, [0.4, 0.08, 0.16], '#fef9c3', [side, 2.21, deck - 0.18], true);
    const brakes = [-0.6, 0.6].map((side) => {
        const light = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.16), new THREE.MeshBasicMaterial({ color: '#7f1d1d' }));
        light.position.set(side, -2.21, deck - 0.18);
        body.add(light);
        return light;
    });
    box(body, [0.55, 0.06, 0.16], '#facc15', [0, -2.23, floor + 0.2], true);
    car.add(body);

    const wheels = [];
    for (const x of [-0.92, 0.92]) for (const y of [-1.45, 1.45]) wheels.push(wheel(car, radius, 0.3, [x, y, radius]));
    shadow(car, 2.6, 5.2);
    car.userData = { body, wheels, brakes, radius };
    return car;
}

/** A person with arms and legs that swing from the shoulders and hips. */
export function makePerson({ shirt, pants, hair, skin = '#e8b48f' }) {
    const person = new THREE.Group();
    const body = new THREE.Group();
    box(body, [0.48, 0.28, 0.66], shirt, [0, 0, 1.22]);
    add(body, new THREE.SphereGeometry(0.17, 16, 12), skin, [0, 0, 1.75]);
    add(body, new THREE.SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair, [0, -0.01, 1.78]).rotation.x = Math.PI / 2;
    const limb = (x, z, length, width, color) => {
        const joint = new THREE.Group();
        joint.position.set(x, 0, z);
        box(joint, [width, width, length], color, [0, 0, -length / 2]);
        body.add(joint);
        return joint;
    };
    const legs = [-0.13, 0.13].map((x) => limb(x, 0.9, 0.9, 0.19, pants));
    const arms = [-0.33, 0.33].map((x) => limb(x, 1.5, 0.66, 0.13, shirt));
    person.add(body);
    person.scale.setScalar(1.25);
    shadow(person, 0.9, 0.9);
    person.userData = { body, legs, arms };
    return person;
}

export function makeBike(color, rider) {
    const bike = new THREE.Group();
    bike.scale.setScalar(1.6);
    const body = new THREE.Group();
    const wheels = [wheel(body, 0.36, 0.24, [0, -0.75, 0.36]), wheel(body, 0.36, 0.18, [0, 0.8, 0.36])];
    box(body, [0.46, 1.2, 0.34], color, [0, 0, 0.66]);
    box(body, [0.3, 0.45, 0.3], color, [0, 0.55, 0.9]);
    box(body, [0.3, 0.6, 0.1], '#111318', [0, -0.35, 0.89]);
    box(body, [0.8, 0.08, 0.06], '#cbd5e1', [0, 0.62, 1.14]);
    box(body, [0.16, 0.08, 0.14], '#fef9c3', [0, 0.82, 0.92], true);
    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.1), new THREE.MeshBasicMaterial({ color: '#7f1d1d' }));
    brake.position.set(0, -0.68, 0.8);
    body.add(brake);

    const human = makePerson(rider);
    const { body: torso, legs, arms } = human.userData;
    // Seated: hips on the saddle, leaning to the handlebars.
    torso.position.set(0, -0.3, 0.05);
    torso.rotation.x = -0.35;
    legs.forEach((leg) => (leg.rotation.x = 1.25));
    arms.forEach((arm) => (arm.rotation.x = 1.3));
    add(torso, new THREE.SphereGeometry(0.22, 16, 12), color, [0, 0, 1.78]);
    body.add(torso);

    bike.add(body);
    shadow(bike, 1, 2.4);
    bike.userData = { body, wheels, brakes: [brake], radius: 0.36 };
    return bike;
}

export function makePlane(color) {
    const plane = new THREE.Group();
    const body = new THREE.Group();
    add(body, new THREE.CylinderGeometry(0.7, 0.4, 7, 14), '#f8fafc', [0, 0, 0]);
    box(body, [10, 1.5, 0.18], color, [0, 0.6, 0.1]);
    box(body, [3.6, 0.9, 0.14], color, [0, -3.1, 0.1]);
    box(body, [0.16, 1.1, 1.5], color, [0, -3.1, 0.8]);
    box(body, [0.9, 1.3, 0.5], '#1e3a5f', [0, 1.3, 0.62]);
    const propeller = new THREE.Group();
    propeller.position.set(0, 3.65, 0);
    box(propeller, [2.6, 0.08, 0.22], '#111318', [0, 0, 0]);
    box(propeller, [0.22, 0.08, 2.6], '#111318', [0, 0, 0]);
    body.add(propeller);
    plane.add(body);
    plane.userData = { body, propeller };
    return plane;
}

/** One frame of walking: `swing` grows with the distance walked. */
export function animateWalk(person, swing, amount) {
    const { legs, arms, body } = person.userData;
    const angle = Math.sin(swing) * 0.75 * amount;
    legs[0].rotation.x = angle;
    legs[1].rotation.x = -angle;
    arms[0].rotation.x = -angle;
    arms[1].rotation.x = angle;
    body.position.z = Math.abs(Math.cos(swing)) * 0.07 * amount;
}

export function animateVehicle(vehicle, meters, braking, lean = 0, squat = 0) {
    const { wheels, brakes, radius, body } = vehicle.userData;
    for (const w of wheels) w.rotation.x -= meters / radius;
    for (const light of brakes) light.material.color.set(braking ? '#ff2d2d' : '#7f1d1d');
    body.rotation.y = lean;
    body.rotation.x = squat;
}
