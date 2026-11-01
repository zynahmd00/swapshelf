import type { Metadata } from 'next';
import './globals.css';
import { SiteHeader } from '@/components/site-header';

export const metadata: Metadata = { title: 'SWAPSHELF — Read more. Spend less. Pass it on.', description: 'A community-powered way to exchange books across Dhaka.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><SiteHeader />{children}<footer className="footer">Made for readers across Dhaka · SWAPSHELF</footer></body></html>;
}
