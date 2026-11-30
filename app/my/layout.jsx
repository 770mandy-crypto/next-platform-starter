// Lets the list be installed to the phone's home screen like an app.
export const metadata = {
    title: { absolute: 'הרשימה שלי' },
    manifest: '/my-manifest.webmanifest',
    appleWebApp: { capable: true, title: 'הרשימה שלי', statusBarStyle: 'default' }
};

export const viewport = { themeColor: '#0f172a', width: 'device-width', initialScale: 1 };

export default function MyLayout({ children }) {
    return children;
}
