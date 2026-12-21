'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';

// The map of a round. Leaflet reaches for `window`, so it is imported in the
// browser only, and the layers are updated in place on every tick instead of
// being rebuilt — that is what makes the red dots glide rather than blink.
//
// Two kinds of mark arrive from the server:
//   exact  — a real position, drawn as a dot (red for everyone else, blue for
//            you) that moves in real time. This is all you get during a scan.
//   fuzzy  — an "approximate area": a wide circle that holds still for the
//            whole cycle. Between scans that is all anyone sees of the others.
const TILES = {
    map: {
        label: 'מפה',
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19
    },
    satellite: {
        label: 'לוויין',
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Esri, Maxar, Earthstar Geographics',
        maxZoom: 19
    }
};

export function GameMap({ marks = [], area = null, scanning = false }) {
    const container = useRef(null);
    const map = useRef(null);
    const leaflet = useRef(null);
    const layers = useRef(new Map());
    const areaLayer = useRef(null);
    const tileLayer = useRef(null);
    const follow = useRef(true);
    const [style, setStyle] = useState('map');
    const [ready, setReady] = useState(false);

    useEffect(() => {
        let cancelled = false;
        import('leaflet').then((mod) => {
            if (cancelled || map.current) return;
            const L = mod.default ?? mod;
            leaflet.current = L;
            map.current = L.map(container.current, { zoomControl: false, attributionControl: true }).setView([32.0853, 34.7818], 16);
            L.control.zoom({ position: 'topright' }).addTo(map.current);
            tileLayer.current = L.tileLayer(TILES.map.url, { attribution: TILES.map.attribution, maxZoom: TILES.map.maxZoom }).addTo(map.current);
            // Panning by hand means "let me look around": stop recentring
            // until the player asks for it with the button.
            map.current.on('dragstart', () => {
                follow.current = false;
            });
            setReady(true);
        });
        return () => {
            cancelled = true;
            map.current?.remove();
            map.current = null;
            layers.current.clear();
            areaLayer.current = null;
        };
    }, []);

    useEffect(() => {
        if (!ready || !tileLayer.current) return;
        const tiles = TILES[style];
        tileLayer.current.setUrl(tiles.url);
        tileLayer.current.options.maxZoom = tiles.maxZoom;
    }, [style, ready]);

    // The play zone, drawn once and then left alone.
    useEffect(() => {
        const L = leaflet.current;
        if (!ready || !L || !map.current) return;
        if (!area) {
            areaLayer.current?.remove();
            areaLayer.current = null;
            return;
        }
        if (!areaLayer.current) {
            areaLayer.current = L.circle([area.lat, area.lng], {
                radius: area.radius,
                color: '#f59e0b',
                weight: 2,
                dashArray: '8 10',
                fill: false
            }).addTo(map.current);
        } else {
            areaLayer.current.setLatLng([area.lat, area.lng]).setRadius(area.radius);
        }
    }, [area, ready]);

    useEffect(() => {
        const L = leaflet.current;
        if (!ready || !L || !map.current) return;
        const seen = new Set();

        for (const mark of marks) {
            seen.add(mark.id);
            const point = [mark.lat, mark.lng];
            const color = mark.isMe ? '#38bdf8' : '#ef4444';
            let layer = layers.current.get(mark.id);

            // A mark that changed kind (fuzzy ⇄ exact) is rebuilt; otherwise
            // it is only moved, which keeps the animation smooth.
            if (layer && layer.exact !== mark.exact) {
                layer.group.remove();
                layers.current.delete(mark.id);
                layer = null;
            }

            if (!layer) {
                const group = L.layerGroup().addTo(map.current);
                if (mark.exact) {
                    const halo = L.circleMarker(point, { radius: 16, color, weight: 1, opacity: 0.35, fillColor: color, fillOpacity: 0.15 }).addTo(group);
                    const dot = L.circleMarker(point, { radius: 8, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }).addTo(group);
                    const label = L.marker(point, {
                        icon: L.divIcon({ className: 'hunt-label', html: escapeHtml(mark.isMe ? 'אני' : mark.name), iconSize: [0, 0] }),
                        interactive: false
                    }).addTo(group);
                    layer = { group, halo, dot, label, exact: true };
                } else {
                    const blob = L.circle(point, { radius: mark.radius ?? 120, color, weight: 2, opacity: 0.6, fillColor: color, fillOpacity: 0.18, dashArray: '6 8' }).addTo(group);
                    const label = L.marker(point, {
                        icon: L.divIcon({ className: 'hunt-label hunt-label-soft', html: `${escapeHtml(mark.name)} · אזור משוער`, iconSize: [0, 0] }),
                        interactive: false
                    }).addTo(group);
                    layer = { group, blob, label, exact: false };
                }
                layers.current.set(mark.id, layer);
            } else if (mark.exact) {
                layer.halo.setLatLng(point);
                layer.dot.setLatLng(point);
                layer.label.setLatLng(point);
            } else {
                layer.blob.setLatLng(point).setRadius(mark.radius ?? 120);
                layer.label.setLatLng(point);
            }

            if (mark.isMe && follow.current) map.current.setView(point, Math.max(map.current.getZoom(), 16), { animate: true });
        }

        for (const [id, layer] of layers.current) {
            if (seen.has(id)) continue;
            layer.group.remove();
            layers.current.delete(id);
        }
    }, [marks, ready]);

    const recentre = () => {
        follow.current = true;
        const me = marks.find((mark) => mark.isMe);
        const target = me ?? marks[0];
        if (target && map.current) map.current.setView([target.lat, target.lng], 17, { animate: true });
    };

    return (
        <div className={`hunt-map ${scanning ? 'is-scanning' : ''}`}>
            <div ref={container} className="hunt-map-canvas" aria-label="מפת המשחק" />
            <div className="hunt-map-buttons">
                <button type="button" onClick={recentre} aria-label="מרכז עליי">
                    ◎
                </button>
                <button type="button" onClick={() => setStyle(style === 'map' ? 'satellite' : 'map')}>
                    {TILES[style === 'map' ? 'satellite' : 'map'].label}
                </button>
            </div>
        </div>
    );
}

function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
