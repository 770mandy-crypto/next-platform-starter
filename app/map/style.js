// The map itself: satellite ground, real elevation, and OpenStreetMap roads, names and buildings.

const NAME = ['coalesce', ['get', 'name:he'], ['get', 'name']];
const FONT = ['Noto Sans Regular'];
const HALO = { 'text-color': '#ffffff', 'text-halo-color': '#0f172a', 'text-halo-width': 1.6 };

export const DRIVABLE = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'];

export const STYLE = {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
        satellite: {
            type: 'raster',
            tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
            tileSize: 256,
            maxzoom: 18,
            attribution: 'צילום: Esri, Maxar, Earthstar Geographics'
        },
        terrain: {
            type: 'raster-dem',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            encoding: 'terrarium',
            tileSize: 256,
            maxzoom: 14,
            attribution: 'גובה: Mapzen Terrain Tiles'
        },
        osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }
    },
    terrain: { source: 'terrain', exaggeration: 1 },
    sky: { 'sky-color': '#7cb7ef', 'horizon-color': '#dbeafe', 'fog-color': '#dbeafe', 'fog-ground-blend': 0.85 },
    layers: [
        { id: 'ground', type: 'background', paint: { 'background-color': '#b9a98a' } },
        { id: 'satellite', type: 'raster', source: 'satellite' },
        {
            id: 'sidewalks',
            type: 'line',
            source: 'osm',
            'source-layer': 'transportation',
            minzoom: 17,
            filter: ['match', ['get', 'class'], DRIVABLE, true, false],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': '#c9c3b6', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 17, 20, 22, 640] }
        },
        {
            id: 'curbs',
            type: 'line',
            source: 'osm',
            'source-layer': 'transportation',
            minzoom: 18,
            filter: ['match', ['get', 'class'], DRIVABLE, true, false],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': '#f1f5f9', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 17, 16, 22, 484] }
        },
        {
            id: 'roads',
            type: 'line',
            source: 'osm',
            'source-layer': 'transportation',
            minzoom: 12,
            filter: ['match', ['get', 'class'], DRIVABLE, true, false],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
                // Faint lines from above, solid asphalt at street level.
                'line-color': ['interpolate', ['linear'], ['zoom'], 16, '#f8fafc', 18, '#3f4450'],
                'line-opacity': ['interpolate', ['linear'], ['zoom'], 16, 0.35, 18, 0.96],
                'line-width': ['interpolate', ['exponential', 2], ['zoom'], 12, 1, 22, 440]
            }
        },
        {
            id: 'lane-marks',
            type: 'line',
            source: 'osm',
            'source-layer': 'transportation',
            minzoom: 18,
            filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], true, false],
            paint: {
                'line-color': '#fde047',
                'line-width': ['interpolate', ['exponential', 2], ['zoom'], 18, 1.5, 22, 10],
                'line-dasharray': [6, 5]
            }
        },
        {
            id: 'buildings',
            type: 'fill-extrusion',
            source: 'osm',
            'source-layer': 'building',
            minzoom: 14,
            filter: ['!=', ['get', 'hide_3d'], true],
            paint: {
                'fill-extrusion-color': [
                    'coalesce',
                    ['get', 'colour'],
                    ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#eadfc8', 25, '#d9ccb4', 80, '#a9bccd']
                ],
                'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
                'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
                'fill-extrusion-opacity': 0.95,
                'fill-extrusion-vertical-gradient': true
            }
        },
        {
            id: 'street-names',
            type: 'symbol',
            source: 'osm',
            'source-layer': 'transportation_name',
            minzoom: 15,
            layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FONT, 'text-size': 13 },
            paint: HALO
        },
        {
            id: 'place-names',
            type: 'symbol',
            source: 'osm',
            'source-layer': 'place',
            filter: ['match', ['get', 'class'], ['city', 'town', 'village', 'suburb', 'neighbourhood'], true, false],
            layout: {
                'text-field': NAME,
                'text-font': FONT,
                'text-size': ['match', ['get', 'class'], 'city', 18, 'town', 15, 13]
            },
            paint: HALO
        }
    ]
};
