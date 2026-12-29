import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Radio, Play, Headphones, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase, PodcastEpisode } from '../lib/supabase';
import { RADIO_WINDOW_LABEL } from '../hooks/useRadioWindow';
import { formatTime } from '../lib/format';

const AUTOPLAY_MS = 7500;
const PODCAST_FALLBACK_COVER = '/media/podcast/principles-to-success.jpg';

interface Action {
  to: string;
  label: string;
  icon?: ReactNode;
  /** Put the icon before the label, as a play button wants. */
  iconLeading?: boolean;
}

interface Slide {
  id: string;
  eyebrow: string;
  title: ReactNode;
  body: string;
  fact?: string;
  image: string;
  imageAlt: string;
  primary: Action;
  secondary?: Action;
}

/*
 * Always present, whether or not anything has been published yet.
 *
 * The photo is served from public/ rather than imgur like the rest of the
 * site's images. It is the largest-paint element on the home page, so it
 * should not depend on a third party being up — and these URLs were already
 * wrong once (imgur.com/<id>.png is the HTML page, not the image).
 */
const MINISTRY_SLIDE: Slide = {
  id: 'ministry',
  eyebrow: 'The Rugged Youth for Christ',
  title: (
    <>
      Rugged for <span className="text-[#C9A84C]">Christ</span>
    </>
  ),
  body:
    'A community of young people being built up in faith and in character — ' +
    'established in Christ, and excellent in the work they are called to.',
  fact: `Morning Devotion on radio, weekdays ${RADIO_WINDOW_LABEL}`,
  image: '/media/hero/crusade.jpg',
  imageAlt: 'The RuggedYouth pastor preaching to the crowd at the God of Elijah crusade',
  primary: { to: '/programs', label: 'Explore programmes', icon: <ArrowRight className="w-4 h-4" /> },
  secondary: { to: '/radio', label: 'Listen live', icon: <Radio className="w-4 h-4" /> },
};

/** Used until the podcast table has something published in it. */
const PODCAST_FALLBACK: Slide = {
  id: 'podcast-fallback',
  eyebrow: 'On the P.O.Dcast',
  title: (
    <>
      Principles To <span className="text-[#C9A84C]">Success</span>
    </>
  ),
  body:
    'Odunayo David on the habits and convictions that carry a young person ' +
    'from intention to result.',
  fact: 'Episode 1 · 6:54',
  image: PODCAST_FALLBACK_COVER,
  imageAlt: 'Cover art for the P.O.Dcast episode Principles To Success',
  primary: { to: '/podcast', label: 'Play the episode', icon: <Play className="w-4 h-4" />, iconLeading: true },
  secondary: { to: '/podcast', label: 'All episodes', icon: <Headphones className="w-4 h-4" /> },
};

function episodeToSlide(ep: PodcastEpisode): Slide {
  const words = ep.title.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop() : null;
  return {
    id: ep.id ?? 'podcast',
    eyebrow: `Latest on the ${ep.show_name || 'P.O.Dcast'}`,
    title: last ? (
      <>
        {words.join(' ')} <span className="text-[#C9A84C]">{last}</span>
      </>
    ) : (
      <span className="text-[#C9A84C]">{ep.title}</span>
    ),
    body: ep.summary || 'A new conversation is up. Press play when you have a quiet moment.',
    fact: [
      ep.episode_number ? `Episode ${ep.episode_number}` : null,
      ep.duration_seconds ? formatTime(ep.duration_seconds) : null,
      ep.guest ? `with ${ep.guest}` : null,
    ].filter(Boolean).join(' · ') || undefined,
    image: ep.cover_url || PODCAST_FALLBACK_COVER,
    imageAlt: `Cover art for ${ep.title}`,
    primary: {
      to: ep.slug ? `/podcast/${ep.slug}` : '/podcast',
      label: 'Play the episode',
      icon: <Play className="w-4 h-4" />,
      iconLeading: true,
    },
    secondary: { to: '/podcast', label: 'All episodes', icon: <Headphones className="w-4 h-4" /> },
  };
}

const HeroCarousel = () => {
  const [slides, setSlides] = useState<Slide[]>([MINISTRY_SLIDE, PODCAST_FALLBACK]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);

  // Swap in the real latest episode once it loads, so the hero stays current
  // as episodes are published rather than being pinned to the first one.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('podcast_episodes')
        .select('*')
        .eq('is_published', true)
        .order('published_at', { ascending: false })
        .limit(1);
      if (cancelled || error || !data?.length) return;
      setSlides([MINISTRY_SLIDE, episodeToSlide(data[0] as PodcastEpisode)]);
    })();
    return () => { cancelled = true; };
  }, []);

  const count = slides.length;
  const go = useCallback((n: number) => setIndex(((n % count) + count) % count), [count]);
  const next = useCallback(() => go(index + 1), [go, index]);
  const prev = useCallback(() => go(index - 1), [go, index]);

  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setIndex(i => (i + 1) % count), AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [paused, count]);

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); prev(); }
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="RuggedYouth highlights"
      onKeyDown={onKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
        touchX.current = null;
      }}
      className="relative overflow-hidden bg-[#0F0E1A]"
    >
      {/* Atmosphere */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 25% 35%, rgba(61,31,110,0.7) 0%, transparent 58%), radial-gradient(ellipse at 80% 70%, rgba(26,60,140,0.5) 0%, transparent 55%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")",
        }}
      />
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#C9A84C]/50 to-transparent" />

      {/* Track */}
      <div className="relative z-10">
        <div
          className="flex transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {slides.map((slide, i) => {
            const active = i === index;
            return (
              <div
                key={slide.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                aria-hidden={!active}
                className="w-full flex-shrink-0"
              >
                <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 lg:py-24">
                  <div className="grid lg:grid-cols-[1.05fr_1fr] gap-10 lg:gap-14 items-center">
                    {/* Copy */}
                    <div
                      className={`order-2 lg:order-1 text-center lg:text-left transition-all duration-700 ${
                        active ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
                      }`}
                    >
                      <div className="inline-flex items-center gap-2.5 mb-6 px-3.5 py-1.5 rounded-full border border-[#C9A84C]/30 bg-[#C9A84C]/8">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C9A84C]" />
                        <span className="text-[#C9A84C] text-[11px] sm:text-xs font-semibold tracking-[0.18em] uppercase">
                          {slide.eyebrow}
                        </span>
                      </div>

                      <h1 className="font-display font-bold text-white leading-[1.05] tracking-tight text-[2.5rem] sm:text-6xl lg:text-6xl xl:text-7xl mb-5">
                        {slide.title}
                      </h1>

                      <p className="text-base sm:text-lg text-white/60 leading-relaxed max-w-xl mx-auto lg:mx-0 mb-8">
                        {slide.body}
                      </p>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3">
                        <Link
                          to={slide.primary.to}
                          tabIndex={active ? 0 : -1}
                          className="inline-flex items-center justify-center gap-2 bg-[#C9A84C] text-[#1A1A2E] px-7 py-3.5 rounded-lg font-semibold text-sm hover:bg-[#E8C97A] transition-colors"
                        >
                          {slide.primary.iconLeading && slide.primary.icon}
                          {slide.primary.label}
                          {!slide.primary.iconLeading && slide.primary.icon}
                        </Link>
                        {slide.secondary && (
                          <Link
                            to={slide.secondary.to}
                            tabIndex={active ? 0 : -1}
                            className="inline-flex items-center justify-center gap-2 bg-white/8 border border-white/20 text-white px-7 py-3.5 rounded-lg font-medium text-sm hover:bg-white/14 transition-colors"
                          >
                            {slide.secondary.icon} {slide.secondary.label}
                          </Link>
                        )}
                      </div>

                      {slide.fact && (
                        <p className="mt-7 text-xs sm:text-[13px] text-white/35 tracking-wide">
                          {slide.fact}
                        </p>
                      )}
                    </div>

                    {/* Image */}
                    <div className="order-1 lg:order-2">
                      <div className="relative rounded-2xl overflow-hidden ring-1 ring-white/10 shadow-2xl shadow-black/50 aspect-[4/3]">
                        {/*
                          The photo is landscape and the episode artwork is
                          nearly square. Rather than cropping one of them
                          badly, the image is contained and a blurred copy
                          of itself fills the panel behind it.
                        */}
                        <img
                          src={slide.image}
                          alt=""
                          aria-hidden="true"
                          loading={i === 0 ? 'eager' : 'lazy'}
                          className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45"
                        />
                        <img
                          src={slide.image}
                          alt={slide.imageAlt}
                          loading={i === 0 ? 'eager' : 'lazy'}
                          decoding="async"
                          className="relative w-full h-full object-contain"
                        />
                        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 to-transparent pointer-events-none" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Controls */}
      {count > 1 && (
        <div className="relative z-20 container mx-auto px-4 sm:px-6 lg:px-8 pb-10 lg:pb-12 -mt-8 lg:-mt-14">
          <div className="flex items-center justify-center lg:justify-start gap-4">
            <div className="flex items-center gap-2" role="tablist" aria-label="Choose a slide">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => go(i)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === index ? 'w-9 bg-[#C9A84C]' : 'w-4 bg-white/25 hover:bg-white/45'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5 ml-1">
              <button
                type="button"
                onClick={prev}
                aria-label="Previous slide"
                className="w-9 h-9 rounded-full border border-white/15 text-white/60 flex items-center justify-center hover:text-white hover:border-[#C9A84C]/50 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Next slide"
                className="w-9 h-9 rounded-full border border-white/15 text-white/60 flex items-center justify-center hover:text-white hover:border-[#C9A84C]/50 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default HeroCarousel;
