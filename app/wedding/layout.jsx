import './wedding.css';

export const metadata = {
    title: 'החתונה של לוי צרבינסקי ופראדי רוט',
    description: 'דף החתונה: פרטי האירוע, גלריה ואישור הגעה.'
};

export default function WeddingLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="wedding-root">
            {children}
        </div>
    );
}
