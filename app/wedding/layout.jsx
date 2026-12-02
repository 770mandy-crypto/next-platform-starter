import './wedding.css';

export const metadata = {
    title: 'החתונה של לוי צרבינסקי ופראדי רוט',
    description: 'דף החתונה: פרטי האירוע, גלריה ואישור הגעה.'
};

// The design is light only: this stops phones' automatic dark mode from
// darkening the page and the RSVP table.
export const viewport = {
    colorScheme: 'only light'
};

export default function WeddingLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="wedding-root">
            {children}
        </div>
    );
}
