import Image from 'next/image';
import Link from 'next/link';
import netlifyLogo from 'public/netlify-logo.svg';
import githubLogo from 'public/images/github-mark-white.svg';

const navItems = [
    { linkText: 'Home', href: '/' },
    { linkText: '🎬 AI Studio', href: '/studio' },
    { linkText: '🧭 Maslul AI', href: '/pilot' },
    { linkText: '🤖 Stock Bot', href: '/bot' },
    { linkText: '📸 Upload', href: '/upload' },
    { linkText: '🗺️ Market', href: '/market' },
    { linkText: '🔍 Scan', href: '/scan' },
    { linkText: '🔑 Setup', href: '/setup' },
    { linkText: 'Revalidation', href: '/revalidation' },
    { linkText: 'Image CDN', href: '/image-cdn' },
    { linkText: 'Edge Function', href: '/edge' },
    { linkText: 'Blobs', href: '/blobs' },
    { linkText: '🛵 ווילי אקספרס', href: '/delivery' },
    { linkText: 'Classics', href: '/classics' },
    { linkText: 'Middleware', href: '/middleware' },
    { linkText: 'Routing', href: '/routing' }
];

export function Header() {
    return (
        <nav className="flex flex-wrap items-center gap-4 pt-6 pb-12 sm:pt-12 md:pb-24">
            <Link href="/">
                <Image src={netlifyLogo} alt="Netlify logo" />
            </Link>
            {!!navItems?.length && (
                <ul className="flex flex-wrap gap-x-4 gap-y-1">
                    {navItems.map((item, index) => (
                        <li key={index}>
                            <Link href={item.href} className="inline-flex px-1.5 py-1 sm:px-3 sm:py-2">
                                {item.linkText}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            <Link
                href="https://github.com/netlify-templates/next-platform-starter"
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto"
            >
                <Image src={githubLogo} alt="GitHub logo" className="w-7" />
            </Link>
        </nav>
    );
}
