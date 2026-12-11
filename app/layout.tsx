import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title: 'Launchroom — Agentic Promo Kit', description: 'Turn a product into a grounded, editable launch campaign.'};
export default function Layout({children}: Readonly<{children: React.ReactNode}>) { return <html lang="en"><body>{children}</body></html>; }
