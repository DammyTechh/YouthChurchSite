import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Quote, Check, AlertCircle, Loader2, PenLine, X } from 'lucide-react';
import {
  supabase,
  PublishedTestimony,
  TestimonyCategory,
  NameDisplay,
  TESTIMONY_CATEGORIES,
} from '../lib/supabase';

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  TESTIMONY_CATEGORIES.map(c => [c.value, c.label]),
);

const NAME_OPTIONS: { value: NameDisplay; label: string; hint: string }[] = [
  { value: 'full',      label: 'My full name',  hint: 'Chidinma Okafor' },
  { value: 'first',     label: 'First name',    hint: 'Chidinma' },
  { value: 'initials',  label: 'Initials',      hint: 'C.O.' },
  { value: 'anonymous', label: 'Anonymous',     hint: 'Name and location hidden' },
];

const emptyForm = {
  full_name: '',
  email: '',
  phone: '',
  location: '',
  name_display: 'full' as NameDisplay,
  title: '',
  body: '',
  category: 'other' as TestimonyCategory,
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

const Testimonies = () => {
  const [items, setItems] = useState<PublishedTestimony[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | TestimonyCategory>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error: err } = await supabase
        .from('published_testimonies')
        .select('*')
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(120);
      if (cancelled) return;
      if (!err && data) setItems(data as PublishedTestimony[]);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    document.body.style.overflow = formOpen ? 'hidden' : '';
    // Open at the top: the sticky heading would otherwise cover the first line.
    if (formOpen) scrollerRef.current?.scrollTo({ top: 0 });
    return () => { document.body.style.overflow = ''; };
  }, [formOpen]);

  const usedCategories = useMemo(() => {
    const present = new Set(items.map(i => i.category));
    return TESTIMONY_CATEGORIES.filter(c => present.has(c.value));
  }, [items]);

  const visible = useMemo(
    () => (filter === 'all' ? items : items.filter(i => i.category === filter)),
    [items, filter],
  );

  const featured = visible.find(i => i.is_featured);
  const rest = featured ? visible.filter(i => i.id !== featured.id) : visible;

  const update = (patch: Partial<typeof form>) => setForm(f => ({ ...f, ...patch }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (form.full_name.trim().length < 2) return setError('Please enter your name.');
    if (form.title.trim().length < 4) return setError('Give your testimony a short title.');
    if (form.body.trim().length < 40) {
      return setError('Please write a little more — at least a few sentences.');
    }

    setSubmitting(true);
    const { error: err } = await supabase.from('testimonies').insert([{
      full_name: form.full_name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      location: form.location.trim() || null,
      name_display: form.name_display,
      title: form.title.trim(),
      body: form.body.trim(),
      category: form.category,
      status: 'pending',
      is_featured: false,
    }]);
    setSubmitting(false);

    if (err) {
      setError('We could not send that. Please check your connection and try again.');
      return;
    }
    setSent(true);
    setForm(emptyForm);
  };

  const closeForm = () => {
    setFormOpen(false);
    setTimeout(() => { setSent(false); setError(null); }, 250);
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4]">
      {/* Header band */}
      <section className="relative bg-[#0F0E1A] overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 20% 25%, rgba(61,31,110,0.5) 0%, transparent 55%), radial-gradient(ellipse at 80% 75%, rgba(26,60,140,0.4) 0%, transparent 55%)',
          }}
        />
        <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16">
          <div className="flex items-center gap-2 mb-5">
            <span className="w-8 h-0.5 bg-[#C9A84C]" />
            <span className="text-[#C9A84C] text-xs font-semibold tracking-[0.2em] uppercase">Testimonies</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-white mb-3">
            What God has <span className="text-[#C9A84C]">done</span>
          </h1>
          <p className="text-white/55 max-w-xl leading-relaxed mb-7">
            Accounts from members of this community, shared in their own words.
            Every testimony is read before it goes up.
          </p>
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9A84C] text-[#1A1A2E] text-sm font-semibold hover:bg-[#E8C97A] transition-colors"
          >
            <PenLine className="w-4 h-4" />
            Share your testimony
          </button>
        </div>
      </section>

      {/* Wall */}
      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-14">
        {usedCategories.length > 1 && (
          <div className="flex flex-wrap gap-2 mb-9">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                filter === 'all'
                  ? 'bg-[#1A1A2E] text-white border-[#1A1A2E]'
                  : 'bg-white text-[#4A4A6A] border-[#E2E0DC] hover:border-[#C9A84C]/50'
              }`}
            >
              All
            </button>
            {usedCategories.map(c => (
              <button
                key={c.value}
                type="button"
                onClick={() => setFilter(c.value)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  filter === c.value
                    ? 'bg-[#1A1A2E] text-white border-[#1A1A2E]'
                    : 'bg-white text-[#4A4A6A] border-[#E2E0DC] hover:border-[#C9A84C]/50'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2, 3, 4, 5].map(i => (
              <div key={i} className="h-52 rounded-xl bg-white border border-[#EEEAE4] animate-pulse" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-[#EEEAE4]">
            <Quote className="w-8 h-8 text-[#C9A84C]/40 mx-auto mb-4" />
            <p className="text-[#1A1A2E] font-medium mb-1">Nothing here yet</p>
            <p className="text-[#4A4A6A] text-sm mb-6">Be the first to share what God has done.</p>
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="px-5 py-2.5 rounded-lg bg-[#1A1A2E] text-white text-sm font-semibold hover:bg-[#2D2D44] transition-colors"
            >
              Share your testimony
            </button>
          </div>
        ) : (
          <>
            {featured && (
              <article className="mb-8 bg-[#1A1A2E] rounded-2xl p-7 sm:p-10">
                <Quote className="w-7 h-7 text-[#C9A84C] mb-5" />
                <h2 className="font-display text-2xl sm:text-3xl text-white font-bold mb-4 leading-snug">
                  {featured.title}
                </h2>
                <p className="text-white/65 leading-[1.8] whitespace-pre-line mb-6 max-w-3xl">
                  {featured.body}
                </p>
                <footer className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="text-[#C9A84C] font-medium">{featured.display_name}</span>
                  {featured.location && <span className="text-white/35">{featured.location}</span>}
                  <span className="text-white/25">·</span>
                  <span className="text-white/35">{CATEGORY_LABEL[featured.category]}</span>
                  <span className="text-white/25">·</span>
                  <span className="text-white/35">{formatDate(featured.created_at)}</span>
                </footer>
              </article>
            )}

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {rest.map(t => (
                <article
                  key={t.id}
                  className="bg-white rounded-xl border border-[#EEEAE4] p-6 flex flex-col hover:border-[#C9A84C]/40 transition-colors"
                >
                  <span className="self-start text-[10px] font-semibold tracking-[0.12em] uppercase text-[#C9A84C] mb-3">
                    {CATEGORY_LABEL[t.category]}
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#1A1A2E] mb-2.5 leading-snug">
                    {t.title}
                  </h3>
                  <p className="text-[#4A4A6A] text-sm leading-relaxed line-clamp-6 whitespace-pre-line flex-1">
                    {t.body}
                  </p>
                  <footer className="mt-5 pt-4 border-t border-[#EEEAE4] text-xs">
                    <span className="text-[#1A1A2E] font-medium">{t.display_name}</span>
                    {t.location && <span className="text-[#A8A6A0]"> · {t.location}</span>}
                    <span className="text-[#A8A6A0]"> · {formatDate(t.created_at)}</span>
                  </footer>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Submission form */}
      {formOpen && (
        <div
          ref={scrollerRef}
          className="fixed inset-0 z-[70] flex items-start justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
          onClick={closeForm}
        >
          <div
            className="bg-white w-full sm:max-w-2xl sm:rounded-2xl my-0 sm:my-8 min-h-screen sm:min-h-0"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EEEAE4] sticky top-0 bg-white sm:rounded-t-2xl z-10">
              <h2 className="font-display text-xl font-bold text-[#1A1A2E]">Share your testimony</h2>
              <button
                type="button"
                onClick={closeForm}
                aria-label="Close"
                className="p-2 -mr-2 rounded-lg text-[#4A4A6A] hover:bg-[#F8F7F4] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {sent ? (
              <div className="px-6 py-14 text-center">
                <div className="w-12 h-12 rounded-full bg-[#C9A84C]/15 flex items-center justify-center mx-auto mb-4">
                  <Check className="w-6 h-6 text-[#C9A84C]" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#1A1A2E] mb-2">Thank you</h3>
                <p className="text-[#4A4A6A] text-sm max-w-sm mx-auto leading-relaxed mb-7">
                  Your testimony has reached us. Someone on the team will read it, and once
                  it is approved it will appear on this page.
                </p>
                <button
                  type="button"
                  onClick={closeForm}
                  className="px-5 py-2.5 rounded-lg bg-[#1A1A2E] text-white text-sm font-semibold hover:bg-[#2D2D44] transition-colors"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="px-6 py-6 space-y-5">
                <p className="text-sm text-[#4A4A6A] leading-relaxed">
                  Write it the way you would tell a friend. Your email and phone number
                  stay with the team — they are never shown on the site.
                </p>

                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
                      Your name <span className="text-[#C9A84C]">*</span>
                    </span>
                    <input
                      required
                      value={form.full_name}
                      onChange={e => update({ full_name: e.target.value })}
                      className="input-field"
                      placeholder="Full name"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Where you are</span>
                    <input
                      value={form.location}
                      onChange={e => update({ location: e.target.value })}
                      className="input-field"
                      placeholder="Ibadan, Nigeria"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Email</span>
                    <input
                      type="email"
                      value={form.email}
                      onChange={e => update({ email: e.target.value })}
                      className="input-field"
                      placeholder="So we can reach you"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Phone</span>
                    <input
                      value={form.phone}
                      onChange={e => update({ phone: e.target.value })}
                      className="input-field"
                      placeholder="Optional"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
                    Title <span className="text-[#C9A84C]">*</span>
                  </span>
                  <input
                    required
                    value={form.title}
                    onChange={e => update({ title: e.target.value })}
                    className="input-field"
                    placeholder="A line that sums it up"
                  />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">What happened</span>
                  <select
                    value={form.category}
                    onChange={e => update({ category: e.target.value as TestimonyCategory })}
                    className="input-field"
                  >
                    {TESTIMONY_CATEGORIES.map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
                    Your testimony <span className="text-[#C9A84C]">*</span>
                  </span>
                  <textarea
                    required
                    rows={8}
                    value={form.body}
                    onChange={e => update({ body: e.target.value })}
                    className="input-field resize-y"
                    placeholder="Tell us what happened, and what it meant to you."
                  />
                  <span className="block text-xs text-[#A8A6A0] mt-1.5">
                    {form.body.trim().length} characters
                  </span>
                </label>

                <fieldset>
                  <legend className="block text-sm font-medium text-[#1A1A2E] mb-2.5">
                    How should your name appear?
                  </legend>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {NAME_OPTIONS.map(opt => (
                      <label
                        key={opt.value}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          form.name_display === opt.value
                            ? 'border-[#C9A84C] bg-[#C9A84C]/5'
                            : 'border-[#E2E0DC] hover:border-[#C9A84C]/40'
                        }`}
                      >
                        <input
                          type="radio"
                          name="name_display"
                          value={opt.value}
                          checked={form.name_display === opt.value}
                          onChange={() => update({ name_display: opt.value })}
                          className="mt-0.5 accent-[#C9A84C]"
                        />
                        <span>
                          <span className="block text-sm text-[#1A1A2E]">{opt.label}</span>
                          <span className="block text-xs text-[#A8A6A0]">{opt.hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                {error && (
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200">
                    <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-700">{error}</p>
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="px-5 py-2.5 rounded-lg border border-[#E2E0DC] text-[#4A4A6A] text-sm font-medium hover:bg-[#F8F7F4] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#C9A84C] text-[#1A1A2E] text-sm font-semibold hover:bg-[#E8C97A] disabled:opacity-60 transition-colors"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {submitting ? 'Sending' : 'Send testimony'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Testimonies;
