import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SIJAYA ELANG — Penjaringan dan Penyaringan BCAD',
  description: 'Sistem Informasi Penjaringan dan Penyaringan Bakal Calon Anggota Dewan. Kejayaan setinggi elang.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FE5000',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
