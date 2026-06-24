import type { Metadata } from 'next';

import './globals.css';
import LoadingBar from '../components/LoadingBar';
import OfflineIndicator from '../components/OfflineIndicator';
import { ServiceWorkerRegistration } from '../components/ServiceWorkerRegistration';
import SplashScreen from '../components/SplashScreen';

export const metadata: Metadata = {
  title: 'پاساژ - پلتفرم فروش محتوا',
  description: 'پلتفرم B2B برای فروشگاه‌های اینستاگرامی ایرانی - ایجاد فروشگاه آنلاین، آپلود محتوا و مدیریت محصولات',
  manifest: '/manifest.json',
  themeColor: '#dc2743',
  viewport: {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 1,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'پاساژ',
  },
  applicationName: 'پاساژ',
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fa" dir="rtl" className="dark">
      <head>
        {/* Task 9.4: PWA meta tags for iOS and Android installation */}
        {/* iOS specific meta tags */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="پاساژ" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

        {/* Android/Chrome specific meta tags */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="application-name" content="پاساژ" />

        {/* Microsoft specific meta tags */}
        <meta name="msapplication-TileColor" content="#dc2743" />
        <meta name="msapplication-TileImage" content="/icons/icon-144x144.png" />
        <meta name="msapplication-config" content="/browserconfig.xml" />

        {/* Task 7.9: Preload critical fonts for performance - Requirements: 6.5 */}
        {/* Preload only the most critical font weights to reduce initial load */}
        <link
          rel="preload"
          href="/fonts/Vazir.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/Vazir-Medium.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />

        {/* Task 7.9: DNS prefetch and preconnect for CDN domains */}
        {/* DNS prefetch resolves domain names early */}
        <link rel="dns-prefetch" href="https://arvancloud.ir" />
        <link rel="dns-prefetch" href="https://bunny.net" />

        {/* Preconnect establishes early connections to critical origins */}
        {/* This includes DNS, TCP, and TLS handshake */}
        <link
          rel="preconnect"
          href="https://arvancloud.ir"
          crossOrigin="anonymous"
        />
        <link
          rel="preconnect"
          href="https://bunny.net"
          crossOrigin="anonymous"
        />

        {/* Preconnect to API domain for faster API calls */}
        <link
          rel="preconnect"
          href={process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}
        />

        {/* Task 7.9: Resource hints for better 3G performance */}
        {/* Prefetch DNS for common external resources */}
        <link rel="dns-prefetch" href="https://fonts.googleapis.com" />

        {/* Enable early hints for critical resources */}
        <meta httpEquiv="x-dns-prefetch-control" content="on" />
      </head>
      <body className="antialiased font-vazir">
        <SplashScreen />
        <LoadingBar />
        <ServiceWorkerRegistration />
        <OfflineIndicator />
        {children}
      </body>
    </html>
  );
}
