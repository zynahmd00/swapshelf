import Link from 'next/link';

export function SiteHeader() {
  return <header className="site-header"><Link className="brand" href="/">SWAP<span>SHELF</span></Link><nav aria-label="Main navigation"><Link href="/discover">Discover</Link><Link href="/sign-in">Sign in</Link><Link className="button button-small" href="/sign-up">Join the community</Link></nav></header>;
}
