import Link from 'next/link';

const links = [['/dashboard', 'Overview'], ['/dashboard/discover', 'Discover books'], ['/dashboard/add-book', 'Add a book'], ['/dashboard/library', 'My library']];
export function DashboardNav() {
  return <nav className="dashboard-nav" aria-label="Dashboard navigation">{links.map(([href, label]) => <Link href={href} key={href}>{label}</Link>)}</nav>;
}
