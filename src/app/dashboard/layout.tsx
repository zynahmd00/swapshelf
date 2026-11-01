import { requireUser } from '@/lib/auth/require-user';
import { DashboardNav } from '@/components/dashboard-nav';

export default async function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireUser();
  return <main className="container page-wrap"><DashboardNav />{children}</main>;
}
