import type { Metadata } from 'next';
import { BRAND } from '@/lib/brand';
import '@fontsource-variable/inter';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import { AppShell } from '@/components/AppShell';
import { asset } from '@/lib/asset';

// Inter (variable), self-hosted from the @fontsource package: bundled at build time,
// so no request leaves the bank's network for a font. See --font-sans in globals.css.

export const metadata: Metadata = {
  title: BRAND.appTitle,
  description: BRAND.appDescription,
  icons: { icon: asset('/favicon.png') },
};

// Set the theme before first paint to avoid a flash.
const noFlash = `(function(){try{var t=localStorage.getItem('c360-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: noFlash }} />
      </head>
      <body>
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
