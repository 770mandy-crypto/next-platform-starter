'use client';

import { useEffect, useRef } from 'react';
import { MARKUP } from './markup';
import { startGirbutz } from './engine';
import './girbutz.css';

// Mounts the game into a fresh DOM subtree each time, so React's strict-mode
// double mount never leaves two canvases or two render loops on the page.
export function Girbutz() {
    const mountRef = useRef(null);

    useEffect(() => {
        const el = mountRef.current;
        if (!el) return undefined;
        el.innerHTML = MARKUP;
        const stop = startGirbutz({ mount: el });
        return () => {
            stop();
            el.innerHTML = '';
        };
    }, []);

    return <div ref={mountRef} className="girbutz" />;
}
