import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Mic, Download, Share2, Check, Headphones } from 'lucide-react';
import { supabase, PodcastEpisode } from '../lib/supabase';
import AudioPlayer from '../components/AudioPlayer';
import { formatTime } from '../lib/format';

const FALLBACK_COVER = '/media/podcast/principles-to-success.jpg';

const episodeLabel = (ep: PodcastEpisode) => {
  const bits: string[] = [];
  if (ep.season && ep.season > 1) bits.push(`S${ep.season}`);
  if (ep.episode_number) bits.push(`Episode ${ep.episode_number}`);
  return bits.join(' · ');
};

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

const Podcast = () => {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();

  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('podcast_episodes')
        .select('*')
        .eq('is_published', true)
        .order('published_at', { ascending: false });
      if (cancelled) return;
      if (!error && data) setEpisodes(data as PodcastEpisode[]);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  // Deep links (/podcast/:slug) pick the episode once the list arrives.
  useEffect(() => {
    if (!episodes.length) return;
    const match = slug ? episodes.find(e => e.slug === slug) : undefined;
    const fallback = match?.id ?? episodes[0].id ?? null;
    setActiveId(prev => prev ?? fallback);
  }, [episodes, slug]);

  const active = useMemo(
    () => episodes.find(e => e.id === activeId) ?? episodes[0],
    [episodes, activeId],
  );

  const select = (ep: PodcastEpisode) => {
    setActiveId(ep.id ?? null);
    if (ep.slug) navigate(`/podcast/${ep.slug}`, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const countPlay = async (ep: PodcastEpisode) => {
    if (!ep.id) return;
    const { error } = await supabase.rpc('increment_podcast_play_count', { ep_id: ep.id });
    if (error) {
      await supabase
        .from('podcast_episodes')
        .update({ play_count: (ep.play_count || 0) + 1 })
        .eq('id', ep.id);
    }
  };

  const share = async (ep: PodcastEpisode) => {
    const url = `${window.location.origin}/podcast/${ep.slug ?? ''}`;
    const payload = { title: `${ep.show_name}: ${ep.title}`, text: ep.summary ?? '', url };
    if (navigator.share) {
      try { await navigator.share(payload); return; } catch { /* dismissed */ }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4]">
      {/* Header band */}
      <section className="relative bg-[#0F0E1A] overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 15% 20%, rgba(61,31,110,0.55) 0%, transparent 55%), radial-gradient(ellipse at 85% 80%, rgba(26,60,140,0.45) 0%, transparent 55%)',
          }}
        />
        <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16">
          <div className="flex items-center gap-2 mb-5">
            <span className="w-8 h-0.5 bg-[#C9A84C]" />
            <span className="text-[#C9A84C] text-xs font-semibold tracking-[0.2em] uppercase">Podcast</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold text-white mb-3">
            The P.O.<span className="text-[#C9A84C]">Dcast</span>
          </h1>
          <p className="text-white/55 max-w-xl leading-relaxed">
            Conversations on faith, character and the work of becoming — recorded for
            young people who want more than motivation.
          </p>

          {/* Now playing */}
          {active && (
            <div className="mt-10 bg-white/[0.06] border border-white/10 rounded-2xl p-5 sm:p-7 backdrop-blur-sm">
              <div className="flex flex-col sm:flex-row gap-6">
                <img
                  src={active.cover_url || FALLBACK_COVER}
                  alt={`Cover art for ${active.title}`}
                  width={176}
                  height={176}
                  loading="eager"
                  className="w-32 h-32 sm:w-44 sm:h-44 rounded-xl object-cover flex-shrink-0 ring-1 ring-white/10"
                />

                <div className="flex-1 min-w-0">
                  <p className="text-[#C9A84C] text-[11px] font-semibold tracking-[0.15em] uppercase mb-1.5">
                    {episodeLabel(active) || 'Latest'}
                  </p>
                  <h2 className="font-display text-2xl text-white font-bold mb-2 leading-snug">
                    {active.title}
                  </h2>
                  {active.summary && (
                    <p className="text-white/50 text-sm leading-relaxed mb-5 line-clamp-3">
                      {active.summary}
                    </p>
                  )}

                  <AudioPlayer
                    key={active.id}
                    src={active.audio_url}
                    fallbackDuration={active.duration_seconds ?? null}
                    onFirstPlay={() => countPlay(active)}
                    tone="dark"
                  />

                  <div className="flex items-center gap-4 mt-5 pt-5 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => share(active)}
                      className="inline-flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-[#C9A84C]" /> : <Share2 className="w-3.5 h-3.5" />}
                      {copied ? 'Link copied' : 'Share'}
                    </button>
                    <a
                      href={active.audio_url}
                      download
                      className="inline-flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                    {typeof active.play_count === 'number' && active.play_count > 0 && (
                      <span className="text-xs text-white/30 ml-auto">
                        {active.play_count} {active.play_count === 1 ? 'play' : 'plays'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Episode list + notes */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2">
            <h2 className="font-display text-2xl font-bold text-[#1A1A2E] mb-1">All episodes</h2>
            <p className="text-[#4A4A6A] text-sm mb-7">
              {loading ? 'Loading…' : `${episodes.length} ${episodes.length === 1 ? 'episode' : 'episodes'} so far`}
            </p>

            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map(i => (
                  <div key={i} className="h-24 rounded-xl bg-white border border-[#EEEAE4] animate-pulse" />
                ))}
              </div>
            ) : episodes.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-xl border border-[#EEEAE4]">
                <Mic className="w-8 h-8 text-[#C9A84C]/40 mx-auto mb-3" />
                <p className="text-[#1A1A2E] font-medium mb-1">No episodes published yet</p>
                <p className="text-[#4A4A6A] text-sm">The first one is on the way.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {episodes.map(ep => {
                  const isActive = ep.id === active?.id;
                  return (
                    <li key={ep.id}>
                      <button
                        type="button"
                        onClick={() => select(ep)}
                        aria-current={isActive}
                        className={`w-full text-left flex gap-4 p-4 rounded-xl border transition-all ${
                          isActive
                            ? 'bg-white border-[#C9A84C]/50 shadow-sm'
                            : 'bg-white border-[#EEEAE4] hover:border-[#C9A84C]/35'
                        }`}
                      >
                        <img
                          src={ep.cover_url || FALLBACK_COVER}
                          alt=""
                          width={64}
                          height={64}
                          loading="lazy"
                          className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#C9A84C] mb-1">
                            {episodeLabel(ep) || ep.show_name}
                          </p>
                          <p className="font-medium text-[#1A1A2E] leading-snug mb-1 truncate">{ep.title}</p>
                          {ep.summary && (
                            <p className="text-[#4A4A6A] text-sm line-clamp-2 leading-relaxed">{ep.summary}</p>
                          )}
                          <p className="text-[#A8A6A0] text-xs mt-2">
                            {formatDate(ep.published_at)}
                            {ep.duration_seconds ? ` · ${formatTime(ep.duration_seconds)}` : ''}
                            {ep.guest ? ` · with ${ep.guest}` : ''}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Show notes */}
          <aside className="lg:col-span-1">
            <div className="lg:sticky lg:top-28 space-y-5">
              {active?.show_notes && (
                <div className="bg-white rounded-xl border border-[#EEEAE4] p-6">
                  <h3 className="font-display text-lg font-bold text-[#1A1A2E] mb-3">Show notes</h3>
                  <div className="text-[#4A4A6A] text-sm leading-relaxed whitespace-pre-line">
                    {active.show_notes}
                  </div>
                </div>
              )}

              <div className="bg-[#1A1A2E] rounded-xl p-6">
                <Headphones className="w-5 h-5 text-[#C9A84C] mb-3" />
                <h3 className="font-display text-lg font-bold text-white mb-2">Never miss one</h3>
                <p className="text-white/50 text-sm leading-relaxed mb-4">
                  New episodes land here first. Join the community and we will let you know
                  when the next conversation drops.
                </p>
                <Link
                  to="/#join"
                  className="inline-block px-4 py-2 rounded-lg bg-[#C9A84C] text-[#1A1A2E] text-sm font-semibold hover:bg-[#E8C97A] transition-colors"
                >
                  Join the community
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
};

export default Podcast;
