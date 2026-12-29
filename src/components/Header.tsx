import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Phone, Mail, ChevronDown } from 'lucide-react';
import { InstagramIcon, YouTubeIcon, FacebookIcon, TikTokIcon } from './BrandIcons';
import { SOCIALS } from '../lib/socials';

const LOGO = 'https://i.imgur.com/bdwOYsa.png';

/** Radio and the podcast are both "listening", so they share one menu. */
const LISTEN = [
  { path: '/radio',   label: 'Radio Live', hint: 'Morning Devotion, live and archived' },
  { path: '/podcast', label: 'Podcast',    hint: 'The P.O.Dcast episodes' },
];

const NAV = [
  { path: '/',            label: 'Home' },
  { path: '/programs',    label: 'Programs' },
  { path: '/live',        label: 'Live' },
  { path: 'listen',       label: 'Listen', group: LISTEN },
  { path: '/testimonies', label: 'Testimonies' },
  { path: '/media',       label: 'Media' },
  { path: '/blog',        label: 'Blog' },
  { path: '/about',       label: 'About' },
];

const Header: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [listenOpen, setListenOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const location = useLocation();
  const listenRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  // Close everything whenever the route changes.
  useEffect(() => { setMenuOpen(false); setListenOpen(false); }, [location.pathname]);

  useEffect(() => {
    if (!listenOpen) return;
    const onDown = (e: MouseEvent) => {
      if (listenRef.current && !listenRef.current.contains(e.target as Node)) setListenOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setListenOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [listenOpen]);

  const isActive = (path: string) => location.pathname === path;
  const listenActive = LISTEN.some(l => location.pathname.startsWith(l.path));

  return (
    <header
      className={`fixed top-0 left-0 w-full z-50 transition-colors duration-300 ${
        isScrolled || menuOpen ? 'bg-[#1A1A2E] shadow-lg shadow-black/30' : 'bg-[#1A1A2E]/85 backdrop-blur-md'
      }`}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3 z-50 flex-shrink-0">
          <div className="w-10 h-10 rounded-lg overflow-hidden ring-1 ring-[#C9A84C]/40">
            <img src={LOGO} alt="" width={40} height={40} className="w-full h-full object-cover" />
          </div>
          <span className="font-display text-lg font-semibold text-white tracking-wide">
            Rugged<span className="text-[#C9A84C]">Youth</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden lg:flex items-center gap-0.5">
          {NAV.map(item =>
            item.group ? (
              <div key={item.label} className="relative" ref={listenRef}>
                <button
                  type="button"
                  onClick={() => setListenOpen(o => !o)}
                  aria-expanded={listenOpen}
                  aria-haspopup="true"
                  className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    listenActive || listenOpen ? 'text-[#E8C97A] bg-white/10' : 'text-white/80 hover:text-white hover:bg-white/8'
                  }`}
                >
                  {item.label}
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${listenOpen ? 'rotate-180' : ''}`} />
                </button>

                {listenOpen && (
                  <div className="absolute right-0 top-full mt-2 w-64 rounded-xl bg-[#1A1A2E] border border-white/10 shadow-xl shadow-black/40 p-1.5">
                    {item.group.map(sub => (
                      <Link
                        key={sub.path}
                        to={sub.path}
                        className={`block px-3 py-2.5 rounded-lg transition-colors ${
                          isActive(sub.path) ? 'bg-[#C9A84C]/15' : 'hover:bg-white/8'
                        }`}
                      >
                        <span className={`block text-sm font-medium ${isActive(sub.path) ? 'text-[#E8C97A]' : 'text-white'}`}>
                          {sub.label}
                        </span>
                        <span className="block text-xs text-white/40 mt-0.5">{sub.hint}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <Link
                key={item.path}
                to={item.path}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive(item.path) ? 'text-[#E8C97A] bg-white/10' : 'text-white/80 hover:text-white hover:bg-white/8'
                }`}
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <button
          className="lg:hidden z-[60] p-2 rounded-md bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-colors"
          onClick={() => setMenuOpen(o => !o)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {menuOpen && (
        <div className="lg:hidden fixed inset-0 bg-black/70 z-40" onClick={() => setMenuOpen(false)} />
      )}

      {/* Mobile drawer */}
      <div
        className={`lg:hidden fixed top-0 right-0 h-full w-[280px] z-50 flex flex-col
          bg-[#1A1A2E] border-l border-[#C9A84C]/20
          transition-transform duration-300 ease-in-out
          ${menuOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg overflow-hidden ring-1 ring-[#C9A84C]/40">
              <img src={LOGO} alt="" width={32} height={32} className="w-full h-full object-cover" />
            </div>
            <span className="font-display text-sm font-semibold text-white">
              Rugged<span className="text-[#C9A84C]">Youth</span>
            </span>
          </div>
          <button
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-5 space-y-1">
          {NAV.map(item =>
            item.group ? (
              <div key={item.label} className="pt-3">
                <p className="px-4 pb-1.5 text-[10px] font-semibold text-white/30 uppercase tracking-[0.15em]">
                  {item.label}
                </p>
                {item.group.map(sub => (
                  <Link
                    key={sub.path}
                    to={sub.path}
                    className={`flex items-center gap-3 py-3 px-4 rounded-xl text-[15px] font-medium transition-colors ${
                      isActive(sub.path)
                        ? 'bg-[#C9A84C]/15 text-[#E8C97A] border-l-2 border-[#C9A84C] pl-[14px]'
                        : 'text-white/80 hover:text-white hover:bg-white/8'
                    }`}
                  >
                    {sub.label}
                  </Link>
                ))}
              </div>
            ) : (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 py-3 px-4 rounded-xl text-[15px] font-medium transition-colors ${
                  isActive(item.path)
                    ? 'bg-[#C9A84C]/15 text-[#E8C97A] border-l-2 border-[#C9A84C] pl-[14px]'
                    : 'text-white/80 hover:text-white hover:bg-white/8'
                }`}
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <div className="px-6 py-4 border-t border-white/10">
          <p className="text-xs font-semibold text-white/30 uppercase tracking-widest mb-3">Follow us</p>
          <div className="flex gap-2 mb-4">
            {[
              { label: 'Instagram', url: SOCIALS.instagram.url, bg: 'bg-gradient-to-br from-[#FEDA75] via-[#D62976] to-[#4F5BD5]', icon: <InstagramIcon className="w-5 h-5" /> },
              { label: 'YouTube',   url: SOCIALS.youtube.url,   bg: 'bg-[#FF0000]', icon: <YouTubeIcon className="w-5 h-5" /> },
              { label: 'Facebook',  url: SOCIALS.facebook.url,  bg: 'bg-[#0866FF]', icon: <FacebookIcon className="w-5 h-5" /> },
              { label: 'TikTok',    url: SOCIALS.tiktok.url,    bg: 'bg-black border border-white/20', icon: <TikTokIcon className="w-[18px] h-[18px]" /> },
            ].map(s => (
              <a
                key={s.label}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-10 h-10 ${s.bg} rounded-xl flex items-center justify-center text-white hover:scale-105 transition-transform shadow-sm`}
                aria-label={s.label}
              >
                {s.icon}
              </a>
            ))}
          </div>

          <div className="space-y-2">
            <a href="tel:+2348145108708" className="flex items-center gap-3 text-sm text-white/60 hover:text-white transition-colors">
              <Phone className="w-4 h-4 text-[#C9A84C] flex-shrink-0" />
              +234 814 510 8708
            </a>
            <a href="mailto:theruggedy@gmail.com" className="flex items-center gap-3 text-sm text-white/60 hover:text-white transition-colors">
              <Mail className="w-4 h-4 text-[#C9A84C] flex-shrink-0" />
              theruggedy@gmail.com
            </a>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
