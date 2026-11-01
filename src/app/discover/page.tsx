import Link from 'next/link';

export default function PublicDiscoverPage() { return <main className="container page-wrap"><div className="eyebrow">Community discovery</div><h1 className="page-title">Books find new readers here.</h1><div className="panel empty-state"><h2>No community listings yet</h2><p className="muted">We’ll show real books shared by readers in Dhaka here. Join the community to add yours.</p><Link className="button" href="/sign-up">Join the community</Link></div></main>; }
