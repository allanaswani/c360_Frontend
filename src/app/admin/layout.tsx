import { OpsShell } from '@/components/admin/OpsShell';

/** Operations: one sidebar for Monitoring, Audit trail, Data health and Users. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <OpsShell>{children}</OpsShell>;
}
