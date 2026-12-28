import './homebrain.css';

export const metadata = {
    title: { absolute: 'צוות בית' },
    manifest: '/homebrain.webmanifest',
    icons: { apple: '/images/homebrain-icon.png' },
    description: 'משימות, נקודות וקניות לכל המשפחה.'
};

export const viewport = { colorScheme: 'only light' };

export default function HomeBrainLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="hb">
            {children}
        </div>
    );
}
