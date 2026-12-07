import { PopupProvider } from '@/components/Popup';
import type { Metadata, Viewport } from 'next';
import './globals.css';

const TITLE = 'SIJAYA ELANG — Penjaringan dan Penyaringan BCAD';
const DESC = 'Sistem Informasi Penjaringan dan Penyaringan Bakal Calon Anggota Dewan. Kejayaan setinggi elang.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://sijaya-elang.vercel.app'),
  title: TITLE,
  description: DESC,
  robots: { index: false, follow: false },
  openGraph: { title: TITLE, description: DESC, siteName: 'SIJAYA ELANG', type: 'website', locale: 'id_ID', url: '/' },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FE5000',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <PopupProvider>{children}</PopupProvider>
      </body>
    </html>
  );
}
