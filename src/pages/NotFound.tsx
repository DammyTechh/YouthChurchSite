import { Link } from 'react-router-dom';

const LINKS = [
  { to: '/programs',    label: 'Programs' },
  { to: '/radio',       label: 'Radio' },
  { to: '/podcast',     label: 'Podcast' },
  { to: '/testimonies', label: 'Testimonies' },
  { to: '/blog',        label: 'Blog' },
];

const NotFound = () => (
  <div className="min-h-[70vh] bg-[#0F0E1A] relative overflow-hidden flex items-center">
    <div
      className="absolute inset-0"
      style={{
        background:
          'radial-gradient(ellipse at 25% 30%, rgba(61,31,110,0.5) 0%, transparent 55%), radial-gradient(ellipse at 75% 70%, rgba(26,60,140,0.4) 0%, transparent 55%)',
      }}
    />
    <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
      <p className="font-mono text-[#C9A84C] text-sm tracking-[0.3em] mb-5">404</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mb-4">
        That page is not here
      </h1>
      <p className="text-white/50 max-w-md mx-auto mb-9 leading-relaxed">
        The link may be old, or the address may have a typo in it. Here is where
        everything else lives.
      </p>

      <div className="flex flex-wrap justify-center gap-2.5 mb-9">
        {LINKS.map(l => (
          <Link
            key={l.to}
            to={l.to}
            className="px-4 py-2 rounded-lg border border-white/15 text-white/70 text-sm hover:border-[#C9A84C]/50 hover:text-white transition-colors"
          >
            {l.label}
          </Link>
        ))}
      </div>

      <Link
        to="/"
        className="inline-block px-6 py-2.5 rounded-lg bg-[#C9A84C] text-[#1A1A2E] text-sm font-semibold hover:bg-[#E8C97A] transition-colors"
      >
        Back to the home page
      </Link>
    </div>
  </div>
);

export default NotFound;
