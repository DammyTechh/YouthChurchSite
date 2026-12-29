import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Plus, Edit, Trash2, Upload, Eye, EyeOff, X, Mic, Loader2, Image as ImageIcon, Music,
} from 'lucide-react';
import { supabase, PodcastEpisode } from '../../lib/supabase';
import { formatTime, formatBytes } from '../../lib/format';

const BUCKET = 'podcast-media';

interface Props {
  notify: (type: 'success' | 'error', text: string) => void;
}

interface FormState {
  show_name: string;
  title: string;
  summary: string;
  show_notes: string;
  episode_number: string;
  season: string;
  guest: string;
  audio_url: string;
  storage_path: string;
  cover_url: string;
  duration_seconds: string;
  file_size_bytes: string;
  published_at: string;
  is_published: boolean;
}

const blank: FormState = {
  show_name: 'P.O.Dcast',
  title: '',
  summary: '',
  show_notes: '',
  episode_number: '',
  season: '1',
  guest: '',
  audio_url: '',
  storage_path: '',
  cover_url: '',
  duration_seconds: '',
  file_size_bytes: '',
  published_at: '',
  is_published: false,
};

const hhmmss = (secs?: number | null) => (secs ? formatTime(secs) : '—');
const mb = formatBytes;

/** Reads the real duration out of an audio file before we upload it. */
function readDuration(file: File): Promise<number | null> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const el = document.createElement('audio');
    const done = (val: number | null) => {
      URL.revokeObjectURL(url);
      resolve(val);
    };
    el.preload = 'metadata';
    el.onloadedmetadata = () => done(isFinite(el.duration) ? Math.round(el.duration) : null);
    el.onerror = () => done(null);
    el.src = url;
    // Never hang the form on a file the browser cannot decode.
    setTimeout(() => done(null), 10000);
  });
}

const toLocalInput = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const AdminPodcast: React.FC<Props> = ({ notify }) => {
  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PodcastEpisode | null>(null);
  const [form, setForm] = useState<FormState>(blank);
  const [busy, setBusy] = useState('');
  const [saving, setSaving] = useState(false);

  const modalScrollRef = useRef<HTMLDivElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('podcast_episodes')
      .select('*')
      .order('published_at', { ascending: false });
    if (error) notify('error', error.message);
    setEpisodes((data as PodcastEpisode[]) || []);
    setLoading(false);
  }, [notify]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (showForm) modalScrollRef.current?.scrollTo({ top: 0 });
  }, [showForm]);

  const set = (patch: Partial<FormState>) => setForm(f => ({ ...f, ...patch }));

  const openNew = () => {
    const next = episodes.reduce((max, e) => Math.max(max, e.episode_number || 0), 0) + 1;
    setEditing(null);
    setForm({ ...blank, episode_number: String(next), published_at: toLocalInput(new Date().toISOString()) });
    setShowForm(true);
  };

  const openEdit = (ep: PodcastEpisode) => {
    setEditing(ep);
    setForm({
      show_name: ep.show_name || 'P.O.Dcast',
      title: ep.title || '',
      summary: ep.summary || '',
      show_notes: ep.show_notes || '',
      episode_number: ep.episode_number != null ? String(ep.episode_number) : '',
      season: ep.season != null ? String(ep.season) : '1',
      guest: ep.guest || '',
      audio_url: ep.audio_url || '',
      storage_path: ep.storage_path || '',
      cover_url: ep.cover_url || '',
      duration_seconds: ep.duration_seconds != null ? String(ep.duration_seconds) : '',
      file_size_bytes: ep.file_size_bytes != null ? String(ep.file_size_bytes) : '',
      published_at: toLocalInput(ep.published_at),
      is_published: !!ep.is_published,
    });
    setShowForm(true);
  };

  const close = () => { setShowForm(false); setEditing(null); setForm(blank); };

  const uploadAudio = async (file: File) => {
    setBusy('Reading audio…');
    const seconds = await readDuration(file);
    setBusy('Uploading audio…');
    const ext = file.name.split('.').pop()?.toLowerCase() || 'mp3';
    const path = `episodes/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
      upsert: true,
      contentType: file.type || undefined,
      cacheControl: '31536000',
    });
    if (error) { notify('error', error.message); setBusy(''); return; }
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    set({
      audio_url: data.publicUrl,
      storage_path: path,
      file_size_bytes: String(file.size),
      ...(seconds ? { duration_seconds: String(seconds) } : {}),
    });
    setBusy('');
    notify('success', seconds ? `Audio uploaded — ${hhmmss(seconds)}` : 'Audio uploaded');
  };

  const uploadCover = async (file: File) => {
    setBusy('Uploading cover…');
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `covers/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
      upsert: true,
      contentType: file.type || undefined,
      cacheControl: '31536000',
    });
    if (error) { notify('error', error.message); setBusy(''); return; }
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    set({ cover_url: data.publicUrl });
    setBusy('');
    notify('success', 'Cover uploaded');
  };

  const save = async () => {
    if (!form.title.trim()) { notify('error', 'The episode needs a title.'); return; }
    if (!form.audio_url.trim()) { notify('error', 'Upload an audio file, or paste an audio link.'); return; }

    const payload = {
      show_name: form.show_name.trim() || 'P.O.Dcast',
      title: form.title.trim(),
      summary: form.summary.trim() || null,
      show_notes: form.show_notes.trim() || null,
      episode_number: form.episode_number ? Number(form.episode_number) : null,
      season: form.season ? Number(form.season) : 1,
      guest: form.guest.trim() || null,
      audio_url: form.audio_url.trim(),
      storage_path: form.storage_path || null,
      cover_url: form.cover_url.trim() || null,
      duration_seconds: form.duration_seconds ? Number(form.duration_seconds) : null,
      file_size_bytes: form.file_size_bytes ? Number(form.file_size_bytes) : null,
      published_at: form.published_at ? new Date(form.published_at).toISOString() : new Date().toISOString(),
      is_published: form.is_published,
    };

    setSaving(true);
    const { error } = editing?.id
      ? await supabase.from('podcast_episodes').update(payload).eq('id', editing.id)
      : await supabase.from('podcast_episodes').insert([payload]);
    setSaving(false);

    if (error) { notify('error', error.message); return; }
    notify('success', editing ? 'Episode updated' : form.is_published ? 'Episode published' : 'Episode saved as draft');
    close();
    void load();
  };

  const togglePublish = async (ep: PodcastEpisode) => {
    const { error } = await supabase
      .from('podcast_episodes')
      .update({ is_published: !ep.is_published })
      .eq('id', ep.id!);
    if (error) { notify('error', error.message); return; }
    notify('success', ep.is_published ? 'Episode hidden from the site' : 'Episode is now live');
    void load();
  };

  const remove = async (ep: PodcastEpisode) => {
    if (!confirm(`Delete "${ep.title}"? This cannot be undone.`)) return;
    if (ep.storage_path) {
      await supabase.storage.from(BUCKET).remove([ep.storage_path]);
    }
    const { error } = await supabase.from('podcast_episodes').delete().eq('id', ep.id!);
    if (error) { notify('error', error.message); return; }
    notify('success', 'Episode deleted');
    void load();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <p className="text-sm text-[#4A4A6A]">
            {loading ? 'Loading…' : `${episodes.length} ${episodes.length === 1 ? 'episode' : 'episodes'}`}
            {!loading && episodes.some(e => !e.is_published) &&
              ` · ${episodes.filter(e => !e.is_published).length} draft`}
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A84C] text-[#1A1A2E] text-sm font-semibold hover:bg-[#E8C97A] transition-colors"
        >
          <Plus className="w-4 h-4" /> New episode
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map(i => <div key={i} className="h-24 rounded-xl bg-white border border-[#EEEAE4] animate-pulse" />)}
        </div>
      ) : episodes.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-[#EEEAE4]">
          <Mic className="w-8 h-8 text-[#C9A84C]/40 mx-auto mb-3" />
          <p className="text-[#1A1A2E] font-medium mb-1">No episodes yet</p>
          <p className="text-[#4A4A6A] text-sm mb-6">Upload the first one and it appears on the podcast page.</p>
          <button onClick={openNew} className="px-5 py-2.5 rounded-lg bg-[#1A1A2E] text-white text-sm font-semibold hover:bg-[#2D2D44] transition-colors">
            New episode
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {episodes.map(ep => (
            <div key={ep.id} className="bg-white rounded-xl border border-[#EEEAE4] p-4 flex flex-col sm:flex-row sm:items-center gap-4">
              {ep.cover_url ? (
                <img src={ep.cover_url} alt="" width={56} height={56} loading="lazy" className="w-14 h-14 rounded-lg object-cover flex-shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-[#F8F7F4] border border-[#EEEAE4] flex items-center justify-center flex-shrink-0">
                  <Music className="w-5 h-5 text-[#A8A6A0]" />
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    ep.is_published ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-[#F8F7F4] text-[#4A4A6A] border border-[#E2E0DC]'
                  }`}>
                    {ep.is_published ? 'Live' : 'Draft'}
                  </span>
                  {ep.episode_number != null && (
                    <span className="text-[11px] text-[#A8A6A0]">Episode {ep.episode_number}</span>
                  )}
                </div>
                <p className="font-medium text-[#1A1A2E] truncate">{ep.title}</p>
                <p className="text-xs text-[#A8A6A0] mt-0.5">
                  {hhmmss(ep.duration_seconds)}
                  {ep.file_size_bytes ? ` · ${mb(ep.file_size_bytes)}` : ''}
                  {ep.play_count ? ` · ${ep.play_count} plays` : ''}
                  {ep.guest ? ` · with ${ep.guest}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => togglePublish(ep)}
                  title={ep.is_published ? 'Hide from site' : 'Publish'}
                  className="p-2 rounded-lg text-[#4A4A6A] hover:text-[#1A1A2E] hover:bg-[#F8F7F4] transition-colors"
                >
                  {ep.is_published ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => openEdit(ep)}
                  title="Edit"
                  className="p-2 rounded-lg text-[#4A4A6A] hover:text-[#1A1A2E] hover:bg-[#F8F7F4] transition-colors"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  onClick={() => remove(ep)}
                  title="Delete"
                  className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Episode form */}
      {showForm && (
        <div
          ref={modalScrollRef}
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm overflow-y-auto p-0 sm:p-4"
          onClick={close}
        >
          <div
            className="bg-white w-full sm:max-w-2xl mx-auto sm:rounded-2xl min-h-screen sm:min-h-0 sm:my-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EEEAE4] sticky top-0 bg-white sm:rounded-t-2xl z-10">
              <h2 className="font-display text-lg font-bold text-[#1A1A2E]">
                {editing ? 'Edit episode' : 'New episode'}
              </h2>
              <button onClick={close} aria-label="Close" className="p-2 -mr-2 rounded-lg text-[#4A4A6A] hover:bg-[#F8F7F4]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-6 space-y-5">
              {/* Audio */}
              <div>
                <label className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
                  Audio file <span className="text-[#C9A84C]">*</span>
                </label>
                <input
                  ref={audioInput}
                  type="file"
                  accept="audio/*,.m4a,.mp3,.wav,.aac"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) void uploadAudio(f); e.target.value = ''; }}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => audioInput.current?.click()}
                    disabled={!!busy}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E0DC] text-sm font-medium text-[#1A1A2E] hover:border-[#C9A84C] disabled:opacity-60 transition-colors"
                  >
                    {busy.startsWith('Uploading audio') || busy.startsWith('Reading')
                      ? <Loader2 className="w-4 h-4 animate-spin" />
                      : <Upload className="w-4 h-4" />}
                    {form.audio_url ? 'Replace audio' : 'Choose audio file'}
                  </button>
                  {form.duration_seconds && (
                    <span className="text-xs text-[#4A4A6A]">
                      {hhmmss(Number(form.duration_seconds))}
                      {form.file_size_bytes ? ` · ${mb(Number(form.file_size_bytes))}` : ''}
                    </span>
                  )}
                </div>
                <input
                  value={form.audio_url}
                  onChange={e => set({ audio_url: e.target.value })}
                  className="input-field mt-3"
                  placeholder="…or paste a direct audio URL"
                />
              </div>

              {/* Cover */}
              <div>
                <label className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Cover art</label>
                <input
                  ref={coverInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) void uploadCover(f); e.target.value = ''; }}
                />
                <div className="flex items-center gap-4">
                  {form.cover_url ? (
                    <img src={form.cover_url} alt="" className="w-16 h-16 rounded-lg object-cover border border-[#EEEAE4]" />
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-[#F8F7F4] border border-[#EEEAE4] flex items-center justify-center">
                      <ImageIcon className="w-5 h-5 text-[#A8A6A0]" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => coverInput.current?.click()}
                    disabled={!!busy}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E0DC] text-sm font-medium text-[#1A1A2E] hover:border-[#C9A84C] disabled:opacity-60 transition-colors"
                  >
                    {busy.startsWith('Uploading cover') ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {form.cover_url ? 'Replace' : 'Upload cover'}
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block sm:col-span-2">
                  <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
                    Title <span className="text-[#C9A84C]">*</span>
                  </span>
                  <input value={form.title} onChange={e => set({ title: e.target.value })} className="input-field" placeholder="Principles To Success" />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Show</span>
                  <input value={form.show_name} onChange={e => set({ show_name: e.target.value })} className="input-field" />
                </label>
                <label className="block">
                  <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Guest</span>
                  <input value={form.guest} onChange={e => set({ guest: e.target.value })} className="input-field" placeholder="Optional" />
                </label>

                <label className="block">
                  <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Episode number</span>
                  <input type="number" min={1} value={form.episode_number} onChange={e => set({ episode_number: e.target.value })} className="input-field" />
                </label>
                <label className="block">
                  <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Season</span>
                  <input type="number" min={1} value={form.season} onChange={e => set({ season: e.target.value })} className="input-field" />
                </label>
              </div>

              <label className="block">
                <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Summary</span>
                <textarea
                  rows={3}
                  value={form.summary}
                  onChange={e => set({ summary: e.target.value })}
                  className="input-field resize-y"
                  placeholder="One or two sentences shown in the episode list."
                />
              </label>

              <label className="block">
                <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Show notes</span>
                <textarea
                  rows={6}
                  value={form.show_notes}
                  onChange={e => set({ show_notes: e.target.value })}
                  className="input-field resize-y"
                  placeholder="Longer notes, scripture references, links."
                />
              </label>

              <label className="block">
                <span className="block text-sm font-medium text-[#1A1A2E] mb-1.5">Publish date</span>
                <input
                  type="datetime-local"
                  value={form.published_at}
                  onChange={e => set({ published_at: e.target.value })}
                  className="input-field"
                />
              </label>

              <label className="flex items-center gap-3 p-3.5 rounded-lg border border-[#E2E0DC] cursor-pointer hover:border-[#C9A84C]/50 transition-colors">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={e => set({ is_published: e.target.checked })}
                  className="w-4 h-4 accent-[#C9A84C]"
                />
                <span>
                  <span className="block text-sm font-medium text-[#1A1A2E]">Publish to the site</span>
                  <span className="block text-xs text-[#A8A6A0]">Leave unticked to keep it as a draft.</span>
                </span>
              </label>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 px-6 py-4 border-t border-[#EEEAE4] sticky bottom-0 bg-white sm:rounded-b-2xl">
              <button onClick={close} className="px-5 py-2.5 rounded-lg border border-[#E2E0DC] text-[#4A4A6A] text-sm font-medium hover:bg-[#F8F7F4] transition-colors">
                Cancel
              </button>
              <button
                onClick={save}
                disabled={saving || !!busy}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#C9A84C] text-[#1A1A2E] text-sm font-semibold hover:bg-[#E8C97A] disabled:opacity-60 transition-colors"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {busy || (editing ? 'Save changes' : 'Save episode')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPodcast;
