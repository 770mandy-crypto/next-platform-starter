// Builds public/ride/city.json from OpenStreetMap data (OpenFreeMap vector tiles).
// Data © OpenStreetMap contributors, ODbL. Run:
//   npm i --no-save @mapbox/vector-tile@1 pbf@3 && NODE_USE_ENV_PROXY=1 node scripts/build-ride-city.mjs
import { writeFileSync } from 'node:fs';
import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';

const ORIGIN = { lat: 40.74195, lon: -73.98905 }; // just south of the Flatiron
const GRID_BEARING = (29 * Math.PI) / 180; // Manhattan's avenues run 29° east of north
// Washington Square in the south to Times Square in the north.
const WEST = -900;
const EAST = 620;
const SOUTH = -1500;
const NORTH = 1950;
const Z = 14;

const M_LAT = 111_320;
const M_LON = M_LAT * Math.cos((ORIGIN.lat * Math.PI) / 180);
// Local metres: x = across town (east), y = uptown along the avenues.
function project([lon, lat]) {
    const e = (lon - ORIGIN.lon) * M_LON;
    const n = (lat - ORIGIN.lat) * M_LAT;
    return [e * Math.cos(GRID_BEARING) - n * Math.sin(GRID_BEARING), e * Math.sin(GRID_BEARING) + n * Math.cos(GRID_BEARING)];
}
const inside = ([x, y], pad = 0) => x >= WEST - pad && x <= EAST + pad && y >= SOUTH - pad && y <= NORTH + pad;
const round = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];

const tileX = (lon) => Math.floor(((lon + 180) / 360) * 2 ** Z);
const tileY = (lat) => {
    const r = (lat * Math.PI) / 180;
    return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** Z);
};

const meta = await (await fetch('https://tiles.openfreemap.org/planet')).json();
const template = meta.tiles[0];
const buildings = [];
const roads = [];
const parks = [];
const names = [];
const subway = [];
const seen = new Set();

for (let x = tileX(ORIGIN.lon - 0.028); x <= tileX(ORIGIN.lon + 0.022); x += 1) {
    for (let y = tileY(ORIGIN.lat + 0.024); y <= tileY(ORIGIN.lat - 0.02); y += 1) {
        const res = await fetch(template.replace('{z}', Z).replace('{x}', x).replace('{y}', y));
        if (!res.ok) throw new Error(`tile ${x}/${y}: ${res.status}`);
        const tile = new VectorTile(new Pbf(new Uint8Array(await res.arrayBuffer())));
        const each = (layer, fn) => {
            const l = tile.layers[layer];
            if (!l) return;
            for (let i = 0; i < l.length; i += 1) {
                const f = l.feature(i);
                const g = f.toGeoJSON(x, y, Z).geometry;
                const multi = g.type.startsWith('Multi');
                for (const part of multi ? g.coordinates : [g.coordinates]) fn(f.properties, part, g.type.replace('Multi', ''));
            }
        };
        each('building', (p, part, type) => {
            if (type !== 'Polygon' || p.hide_3d) return;
            const ring = part[0].slice(0, -1).map(project).map(round);
            if (ring.length < 3 || !ring.every((q) => inside(q, 30))) return;
            const key = ring.map((q) => q.join()).sort().join(';');
            if (seen.has(key)) return;
            seen.add(key);
            const item = { h: Math.round(p.render_height || 10), b: Math.round(p.render_min_height || 0), p: ring.flat() };
            if (p.colour) item.c = p.colour;
            buildings.push(item);
        });
        each('transportation', (p, part, type) => {
            if (type !== 'LineString' || p.brunnel === 'tunnel') return;
            if (!['primary', 'secondary', 'tertiary', 'minor'].includes(p.class)) return;
            const line = part.map(project).map(round);
            if (!line.some((q) => inside(q, 60))) return;
            roads.push({ c: p.class === 'minor' ? 0 : p.class === 'primary' ? 2 : 1, o: p.oneway || 0, p: line.flat() });
        });
        each('transportation_name', (p, part, type) => {
            if (type !== 'LineString' || !p.name) return;
            const line = part.map(project).map(round);
            if (line.some((q) => inside(q))) names.push({ n: p.name, p: line.flat() });
        });
        each('poi', (p, part, type) => {
            if (type !== 'Point' || p.subclass !== 'subway_entrance') return;
            const at = round(project(part));
            if (inside(at) && !subway.some((q) => q[0] === at[0] && q[1] === at[1])) subway.push(at);
        });
        const green = (p, part, type) => {
            if (type !== 'Polygon' || !['park', 'grass', 'garden', 'wood'].includes(p.class)) return;
            const ring = part[0].map(project).map(round);
            if (ring.some((q) => inside(q))) parks.push(ring.flat());
        };
        each('landcover', green);
        each('landuse', green);
        each('park', green);
    }
}

const out = { bounds: [WEST, SOUTH, EAST, NORTH], buildings, roads, parks, names, subway };
writeFileSync(new URL('../public/ride/city.json', import.meta.url), JSON.stringify(out));
console.log(buildings.length, 'buildings', roads.length, 'roads', parks.length, 'parks', subway.length, 'subway entrances');
