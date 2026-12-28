// Original artwork for the screens.

export function House() {
    return (
        <svg viewBox="0 0 240 170" className="hb-house" aria-hidden="true">
            <ellipse cx="120" cy="150" rx="110" ry="14" fill="#8cc265" />
            <rect x="160" y="30" width="18" height="40" rx="5" fill="#e79a6b" />
            <rect x="58" y="72" width="124" height="76" rx="12" fill="#f8c39c" />
            <path d="M42 80 L112 24 Q120 18 128 24 L198 80 Q200 92 186 90 L120 40 L54 90 Q40 92 42 80Z" fill="#5b83d6" />
            <path d="M54 86 L120 36 L186 86Z" fill="#f8c39c" />
            <rect x="112" y="92" width="36" height="56" rx="17" fill="#8b5cf6" />
            <circle cx="139" cy="122" r="4" fill="#fbbf24" />
            <rect x="73" y="92" width="26" height="26" rx="6" fill="#bfdbfe" stroke="#5b83d6" strokeWidth="4" />
            <path d="M86 92v26M73 105h26" stroke="#5b83d6" strokeWidth="3" />
            <g fill="#6fae52">
                <circle cx="38" cy="132" r="19" />
                <circle cx="60" cy="140" r="14" />
                <circle cx="204" cy="132" r="18" />
            </g>
            <path d="M168 150v-22l5-6 5 6v22M183 150v-22l5-6 5 6v22M165 136h31" stroke="#f3dcc0" strokeWidth="6" fill="none" />
        </svg>
    );
}

export function Avatar({ name, avatar, size = 64 }) {
    return (
        <span className="hb-avatar" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
            {avatar ?? [...name][0]}
        </span>
    );
}

const PATHS = {
    home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
    family: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9c0-3.5 2.5-6 6-6s6 2.5 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6',
    shopping: 'M3 4h2l2 11h11l2-8H6M9 20h.01M17 20h.01',
    gear: 'M6 9h12v11H6zM9 9V6a3 3 0 0 1 6 0v3M9 14h6',
    person: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10c0-4 3-7 7-7s7 3 7 7'
};

export function Icon({ name }) {
    return (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={PATHS[name]} />
        </svg>
    );
}
