import './homebrain.css';

export const metadata = {
    title: { absolute: 'HomeBrain' },
    description: 'המוח של הבית: משימות ותזכורות לכל המשפחה.'
};

export const viewport = { colorScheme: 'only light' };

export default function HomeBrainLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="hb">
            {children}
        </div>
    );
}
