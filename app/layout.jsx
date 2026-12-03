import { Plus_Jakarta_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-jakarta' });
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-plex-mono' });

export const metadata = {
  title: 'Kasir POS · Warung Mama Imah',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#800909',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${jakarta.variable} ${plexMono.variable}`}>
      <body>
        {children}
        <noscript>Aplikasi kasir butuh JavaScript aktif.</noscript>
      </body>
    </html>
  );
}
