// The map itself: satellite ground, real elevation, and OpenStreetMap roads, names and buildings.

const NAME = ['coalesce', ['get', 'name:he'], ['get', 'name']];
const FONT = ['Noto Sans Regular'];
const HALO = { 'text-color': '#ffffff', 'text-halo-color': '#0f172a', 'text-halo-width': 1.6 };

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
            id: 'roads',
            type: 'line',
            source: 'osm',
            'source-layer': 'transportation',
            minzoom: 12,
            filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor'], true, false],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
                'line-color': '#f8fafc',
                'line-opacity': 0.35,
                'line-width': ['interpolate', ['exponential', 2], ['zoom'], 12, 1, 20, 40]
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
