'use client';

// The gate. Everything except /login requires a signed-in session; the TopBar only
// exists for authed users. Redirects are client-side because the session is a
// cross-origin cookie owned by Django — the server-side enforcement is the API's
// job (it 401/403s), this just keeps the UI honest about what's reachable.

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { asset } from '@/lib/asset';
import { TopBar } from './TopBar';
import { TelemetryTracker } from './TelemetryTracker';
import s from './ui.module.css';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const onLogin = pathname === '/login';

  useEffect(() => {
    if (status === 'anon' && !onLogin) router.replace('/login');
    if (status === 'authed' && onLogin) router.replace('/');
  }, [status, onLogin, router]);

  // The sign-in screen owns the full viewport (no top bar).
  if (onLogin) return <>{children}</>;

  // Booting, or bouncing an unauthenticated visitor to /login.
  if (status !== 'authed') return <BootSplash />;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <TelemetryTracker />
      <TopBar />
      {children}
    </div>
  );
}

function BootSplash() {
  // After a few seconds, say what is happening. A logo that just pulses for a
  // minute (as when the warehouse is congested) reads as a broken app.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={s.bootSplash} aria-busy="true">
      <div className={s.bootMark}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a 26px static mark under the base path; next/image adds nothing here */}
        <img src={asset('/hfcb-mark.png')} alt="" width={26} height={25} />
      </div>
      <div className={s.bootName}>Customer 360</div>
      <div className={s.bootPulse} />
      <div className={`${s.bootNote} ${slow ? s.bootNoteOn : ''}`} role="status">
        {slow ? 'Still connecting. The server is responding slowly right now; this can take up to a minute.' : ' '}
      </div>
    </div>
  );
}
