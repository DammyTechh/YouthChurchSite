import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check, Archive, Trash2, Star, Mail, Phone, MapPin, Quote, Loader2, Undo2, StickyNote,
} from 'lucide-react';
import {
  supabase, Testimony, TestimonyStatus, TESTIMONY_CATEGORIES,
} from '../../lib/supabase';

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  TESTIMONY_CATEGORIES.map(c => [c.value, c.label]),
);

const NAME_RULE: Record<string, string> = {
  full: 'full name',
  first: 'first name only',
  initials: 'initials only',
  anonymous: 'anonymous',
};

interface Props {
  notify: (type: 'success' | 'error', text: string) => void;
}

const TABS: { id: TestimonyStatus; label: string }[] = [
  { id: 'pending',   label: 'Awaiting review' },
  { id: 'published', label: 'Published' },
  { id: 'archived',  label: 'Archived' },
];

const formatDateTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

const AdminTestimonies: React.FC<Props> = ({ notify }) => {
  const [rows, setRows] = useState<Testimony[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TestimonyStatus>('pending');
  const [working, setWorking] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('testimonies')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) notify('error', error.message);
    setRows((data as Testimony[]) || []);
    setLoading(false);
  }, [notify]);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => ({
    pending: rows.filter(r => r.status === 'pending').length,
    published: rows.filter(r => r.status === 'published').length,
    archived: rows.filter(r => r.status === 'archived').length,
  }), [rows]);

  const visible = useMemo(() => rows.filter(r => r.status === tab), [rows, tab]);

  const patch = async (row: Testimony, changes: Partial<Testimony>, message: string) => {
    setWorking(row.id!);
    const { error } = await supabase
      .from('testimonies')
      .update({ ...changes, reviewed_at: new Date().toISOString() })
      .eq('id', row.id!);
    setWorking(null);
    if (error) { notify('error', error.message); return; }
    notify('success', message);
    void load();
  };

  const remove = async (row: Testimony) => {
    if (!confirm(`Delete the testimony from ${row.full_name}? This cannot be undone.`)) return;
    setWorking(row.id!);
    const { error } = await supabase.from('testimonies').delete().eq('id', row.id!);
    setWorking(null);
    if (error) { notify('error', error.message); return; }
    notify('success', 'Testimony deleted');
    void load();
  };

  const saveNote = async (row: Testimony) => {
    setWorking(row.id!);
    const { error } = await supabase
      .from('testimonies')
      .update({ admin_note: noteText.trim() || null })
      .eq('id', row.id!);
    setWorking(null);
    if (error) { notify('error', error.message); return; }
    setNoteFor(null);
    setNoteText('');
    notify('success', 'Note saved');
    void load();
  };

  return (
    <div>
      {/* Status tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
              tab === t.id
                ? 'bg-[#1A1A2E] text-white border-[#1A1A2E]'
                : 'bg-white text-[#4A4A6A] border-[#E2E0DC] hover:border-[#C9A84C]/50'
            }`}
          >
            {t.label}
            <span className={`ml-2 text-xs ${tab === t.id ? 'text-[#C9A84C]' : 'text-[#A8A6A0]'}`}>
              {counts[t.id]}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map(i => <div key={i} className="h-40 rounded-xl bg-white border border-[#EEEAE4] animate-pulse" />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-[#EEEAE4]">
          <Quote className="w-8 h-8 text-[#C9A84C]/40 mx-auto mb-3" />
          <p className="text-[#1A1A2E] font-medium mb-1">
            {tab === 'pending' ? 'Nothing waiting for review' : tab === 'published' ? 'Nothing published yet' : 'Nothing archived'}
          </p>
          <p className="text-[#4A4A6A] text-sm">
            {tab === 'pending'
              ? 'New submissions from the website land here.'
              : 'Move testimonies here from the review queue.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map(row => {
            const isBusy = working === row.id;
            return (
              <article key={row.id} className="bg-white rounded-xl border border-[#EEEAE4] overflow-hidden">
                <div className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="text-[10px] font-semibold tracking-[0.12em] uppercase text-[#C9A84C]">
                          {CATEGORY_LABEL[row.category] || row.category}
                        </span>
                        {row.is_featured && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#C9A84C]/12 text-[#8A6F1F] border border-[#C9A84C]/30">
                            <Star className="w-2.5 h-2.5 fill-current" /> Featured
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#1A1A2E] leading-snug">{row.title}</h3>
                    </div>
                    <span className="text-xs text-[#A8A6A0] flex-shrink-0">{formatDateTime(row.created_at)}</span>
                  </div>

                  <p className="text-[#4A4A6A] text-sm leading-relaxed whitespace-pre-line mb-4">{row.body}</p>

                  {/* Submitter details — admin only */}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#4A4A6A] pt-4 border-t border-[#EEEAE4]">
                    <span className="font-medium text-[#1A1A2E]">{row.full_name}</span>
                    <span className="text-[#A8A6A0]">shows as {NAME_RULE[row.name_display]}</span>
                    {row.location && (
                      <span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#A8A6A0]" />{row.location}</span>
                    )}
                    {row.email && (
                      <a href={`mailto:${row.email}`} className="inline-flex items-center gap-1.5 hover:text-[#C9A84C] transition-colors">
                        <Mail className="w-3.5 h-3.5 text-[#A8A6A0]" />{row.email}
                      </a>
                    )}
                    {row.phone && (
                      <a href={`tel:${row.phone}`} className="inline-flex items-center gap-1.5 hover:text-[#C9A84C] transition-colors">
                        <Phone className="w-3.5 h-3.5 text-[#A8A6A0]" />{row.phone}
                      </a>
                    )}
                  </div>

                  {row.admin_note && noteFor !== row.id && (
                    <p className="mt-3 text-xs text-[#4A4A6A] bg-[#F8F7F4] border border-[#EEEAE4] rounded-lg px-3 py-2">
                      <span className="font-medium text-[#1A1A2E]">Internal note: </span>{row.admin_note}
                    </p>
                  )}

                  {noteFor === row.id && (
                    <div className="mt-3 flex flex-col sm:flex-row gap-2">
                      <input
                        autoFocus
                        value={noteText}
                        onChange={e => setNoteText(e.target.value)}
                        placeholder="Note for the team (never shown publicly)"
                        className="input-field flex-1"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => saveNote(row)}
                          className="px-4 py-2 rounded-lg bg-[#1A1A2E] text-white text-sm font-medium hover:bg-[#2D2D44] transition-colors"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => { setNoteFor(null); setNoteText(''); }}
                          className="px-4 py-2 rounded-lg border border-[#E2E0DC] text-[#4A4A6A] text-sm hover:bg-[#F8F7F4] transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 px-5 py-3 bg-[#FAFAF8] border-t border-[#EEEAE4]">
                  {isBusy && <Loader2 className="w-4 h-4 animate-spin text-[#C9A84C]" />}

                  {row.status !== 'published' && (
                    <button
                      onClick={() => patch(row, { status: 'published' }, 'Testimony published')}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C9A84C] text-[#1A1A2E] text-xs font-semibold hover:bg-[#E8C97A] disabled:opacity-60 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" /> Publish
                    </button>
                  )}

                  {row.status === 'published' && (
                    <>
                      <button
                        onClick={() => patch(row, { is_featured: !row.is_featured }, row.is_featured ? 'Removed from featured' : 'Set as the featured testimony')}
                        disabled={isBusy}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-60 ${
                          row.is_featured
                            ? 'bg-[#C9A84C]/12 text-[#8A6F1F] border-[#C9A84C]/40 hover:bg-[#C9A84C]/20'
                            : 'bg-white text-[#4A4A6A] border-[#E2E0DC] hover:border-[#C9A84C]'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${row.is_featured ? 'fill-current' : ''}`} />
                        {row.is_featured ? 'Featured' : 'Feature'}
                      </button>
                      <button
                        onClick={() => patch(row, { status: 'pending', is_featured: false }, 'Moved back to review')}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-[#4A4A6A] text-xs font-medium border border-[#E2E0DC] hover:border-[#C9A84C] disabled:opacity-60 transition-colors"
                      >
                        <Undo2 className="w-3.5 h-3.5" /> Unpublish
                      </button>
                    </>
                  )}

                  {row.status !== 'archived' && (
                    <button
                      onClick={() => patch(row, { status: 'archived', is_featured: false }, 'Testimony archived')}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-[#4A4A6A] text-xs font-medium border border-[#E2E0DC] hover:border-[#C9A84C] disabled:opacity-60 transition-colors"
                    >
                      <Archive className="w-3.5 h-3.5" /> Archive
                    </button>
                  )}

                  {row.status === 'archived' && (
                    <button
                      onClick={() => patch(row, { status: 'pending' }, 'Moved back to review')}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-[#4A4A6A] text-xs font-medium border border-[#E2E0DC] hover:border-[#C9A84C] disabled:opacity-60 transition-colors"
                    >
                      <Undo2 className="w-3.5 h-3.5" /> Restore
                    </button>
                  )}

                  <button
                    onClick={() => { setNoteFor(row.id!); setNoteText(row.admin_note || ''); }}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-[#4A4A6A] text-xs font-medium border border-[#E2E0DC] hover:border-[#C9A84C] disabled:opacity-60 transition-colors"
                  >
                    <StickyNote className="w-3.5 h-3.5" /> {row.admin_note ? 'Edit note' : 'Add note'}
                  </button>

                  <button
                    onClick={() => remove(row)}
                    disabled={isBusy}
                    className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-red-500 text-xs font-medium hover:bg-red-50 disabled:opacity-60 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminTestimonies;
