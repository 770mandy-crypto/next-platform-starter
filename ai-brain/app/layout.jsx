import './globals.css';

export const metadata = {
  title: 'AI BRAIN',
  description: 'מערכת AI שמקבלת מטרה, מתכננת, חוקרת ומבצעת — בעזרת כלים שאתה מאשר.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
