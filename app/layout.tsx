import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'TAMBRA Production OS 2.0', description: 'Garment production management for TAMBRA' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
