import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Upload, Trash2, Eye, EyeOff, Loader2, Radio as RadioIcon, Circle, Square,
  AlertCircle, Edit, Check, X,
} from 'lucide-react';
import { supabase, RadioRecording } from '../../lib/supabase';
import { formatTime, formatBytes } from '../../lib/format';

const BUCKET = 'radio-recordings';
const PROGRAM = 'Morning Devotion';

/** Same stream the public radio page plays. */
export const LIVE_STREAM_URL =
  'https://cast5.my-control-panel.com/proxy/princefm/stream?listening-from-radio-garden=1685336566';

interface Props {
  notify: (type: 'success' | 'error', text: string) => void;
}

const hhmmss = (secs?: number | null) => (secs ? formatTime(secs) : '—');
const mb = formatBytes;

const today = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const prettyDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

function readDuration(blob: Blob): Promise<number | null> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(blob);
    const el = document.createElement('audio');
    const done = (v: number | null) => { URL.revokeObjectURL(url); resolve(v); };
    el.preload = 'metadata';
    el.onloadedmetadata = () => done(isFinite(el.duration) ? Math.round(el.duration) : null);
    el.onerror = () => done(null);
    el.src = url;
    setTimeout(() => done(null), 10000);
  });
}

const AdminRadio: React.FC<Props> = ({ notify }) => {
  const [rows, setRows] = useState<RadioRecording[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  // Manual upload
  const [uploadDate, setUploadDate] = useState(today());
  const [uploadTitle, setUploadTitle] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  // Live capture
  const [capturing, setCapturing] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const chunksRef = useRef<Uint8Array[]>([]);
  const tickRef = useRef<number | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('radio_recordings')
      .select('*')
      .order('broadcast_date', { ascending: false })
      .limit(90);
    if (error) notify('error', error.message);
    setRows((data as RadioRecording[]) || []);
    setLoading(false);
  }, [notify]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => () => {
    abortRef.current?.abort();
    if (tickRef.current) window.clearInterval(tickRef.current);
  }, []);

  /** Uploads bytes to storage and upserts the row for that date. */
  const store = async (blob: Blob, date: string, title: string, seconds: number | null) => {
    const path = `radio/${date}.mp3`;

    setBusy('Uploading audio…');
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, blob, {
      upsert: true,
      contentType: 'audio/mpeg',
      cacheControl: '31536000',
    });
    if (upErr) { notify('error', upErr.message); setBusy(''); return false; }

    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);

    setBusy('Saving record…');
    const { error: rowErr } = await supabase
      .from('radio_recordings')
      .upsert([{
        program_name: PROGRAM,
        title: title.trim() || `${PROGRAM} — ${date}`,
        broadcast_date: date,
        audio_url: pub.publicUrl,
        storage_path: path,
        duration_seconds: seconds,
        file_size_bytes: blob.size,
        is_published: true,
      }], { onConflict: 'program_name,broadcast_date' });

    setBusy('');
    if (rowErr) { notify('error', rowErr.message); return false; }
    void load();
    return true;
  };

  const handleFile = async (file: File) => {
    setBusy('Reading file…');
    const seconds = await readDuration(file);
    const ok = await store(file, uploadDate, uploadTitle, seconds);
    if (ok) {
      notify('success', `Broadcast for ${uploadDate} is live on the radio page.`);
      setUploadTitle('');
    }
  };

  const startCapture = async () => {
    setCaptureError(null);
    chunksRef.current = [];
    setElapsed(0);

    const controller = new AbortController();
    abortRef.current = controller;

    let response: Response;
    try {
      response = await fetch(LIVE_STREAM_URL, { signal: controller.signal, mode: 'cors' });
    } catch {
      setCaptureError(
        'The browser could not open the stream directly — the radio host does not allow it from a web page. ' +
        'The scheduled recorder still captures the broadcast on the server. To add a recording by hand, use the upload below.',
      );
      return;
    }

    if (!response.ok || !response.body) {
      setCaptureError(`The stream responded with ${response.status}. Check that the station is on air.`);
      return;
    }

    setCapturing(true);
    tickRef.current = window.setInterval(() => setElapsed(e => e + 1), 1000);

    const reader = response.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunksRef.current.push(value);
      }
    } catch {
      // Stopping the capture aborts the reader; that is the normal exit.
    }
  };

  const stopCapture = async () => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (tickRef.current) { window.clearInterval(tickRef.current); tickRef.current = null; }
    setCapturing(false);

    const parts = chunksRef.current;
    chunksRef.current = [];
    if (!parts.length) { notify('error', 'Nothing was captured.'); return; }

    const blob = new Blob(parts as BlobPart[], { type: 'audio/mpeg' });
    if (blob.size < 20_000) { notify('error', 'The capture was too short to save.'); return; }

    const date = today();
    const seconds = (await readDuration(blob)) ?? elapsed;
    const ok = await store(blob, date, `${PROGRAM} — ${date}`, seconds);
    if (ok) notify('success', `Captured ${hhmmss(seconds)} and published it.`);
  };

  const togglePublish = async (row: RadioRecording) => {
    const { error } = await supabase
      .from('radio_recordings')
      .update({ is_published: !row.is_published })
      .eq('id', row.id!);
    if (error) { notify('error', error.message); return; }
    notify('success', row.is_published ? 'Hidden from the radio page' : 'Published to the radio page');
    void load();
  };

  const saveTitle = async (row: RadioRecording) => {
    const { error } = await supabase
      .from('radio_recordings')
      .update({ title: renameText.trim() || row.title })
      .eq('id', row.id!);
    if (error) { notify('error', error.message); return; }
    setRenaming(null);
    notify('success', 'Title updated');
    void load();
  };

  const remove = async (row: RadioRecording) => {
    if (!confirm(`Delete the broadcast from ${row.broadcast_date}? This cannot be undone.`)) return;
    if (row.storage_path) await supabase.storage.from(BUCKET).remove([row.storage_path]);
    const { error } = await supabase.from('radio_recordings').delete().eq('id', row.id!);
    if (error) { notify('error', error.message); return; }
    notify('success', 'Broadcast deleted');
    void load();
  };

  const missingToday = !rows.some(r => r.broadcast_date === today());

  return (
    <div className="space-y-6">
      {/* Capture + upload */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Live capture */}
        <div className="bg-white rounded-xl border border-[#EEEAE4] p-5">
          <div className="flex items-center gap-2 mb-1">
            <RadioIcon className="w-4 h-4 text-[#C9A84C]" />
            <h3 className="font-display text-base font-bold text-[#1A1A2E]">Record the live stream</h3>
          </div>
          <p className="text-xs text-[#4A4A6A] leading-relaxed mb-4">
            Captures the broadcast while this tab stays open. The scheduled recorder on the server
            does this automatically each morning — use this when you want a copy right now.
          </p>

          {captureError && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 mb-4">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 leading-relaxed">{captureError}</p>
            </div>
          )}

          {capturing ? (
            <div className="flex items-center gap-4">
              <button
                onClick={stopCapture}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1A1A2E] text-white text-sm font-semibold hover:bg-[#2D2D44] transition-colors"
              >
                <Square className="w-4 h-4 fill-current" /> Stop and save
              </button>
              <span className="inline-flex items-center gap-2 text-sm text-[#4A4A6A]">
                <Circle className="w-2.5 h-2.5 fill-red-500 text-red-500 animate-pulse" />
                <span className="font-mono tabular-nums">{hhmmss(elapsed)}</span>
              </span>
            </div>
          ) : (
            <button
              onClick={startCapture}
              disabled={!!busy}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E0DC] text-sm font-semibold text-[#1A1A2E] hover:border-[#C9A84C] disabled:opacity-60 transition-colors"
            >
              <Circle className="w-4 h-4 fill-red-500 text-red-500" /> Start recording
            </button>
          )}

          <p className="text-[11px] text-[#A8A6A0] mt-3">
            Leaving this page stops the capture.
          </p>
        </div>

        {/* Manual upload */}
        <div className="bg-white rounded-xl border border-[#EEEAE4] p-5">
          <div className="flex items-center gap-2 mb-1">
            <Upload className="w-4 h-4 text-[#C9A84C]" />
            <h3 className="font-display text-base font-bold text-[#1A1A2E]">Upload a broadcast</h3>
          </div>
          <p className="text-xs text-[#4A4A6A] leading-relaxed mb-4">
            For a morning the scheduled recorder missed. Uploading for a date that already
            has a recording replaces it.
          </p>

          <div className="space-y-3">
            <label className="block">
              <span className="block text-xs font-medium text-[#1A1A2E] mb-1.5">Broadcast date</span>
              <input
                type="date"
                value={uploadDate}
                max={today()}
                onChange={e => setUploadDate(e.target.value)}
                className="input-field"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-[#1A1A2E] mb-1.5">Title</span>
              <input
                value={uploadTitle}
                onChange={e => setUploadTitle(e.target.value)}
                className="input-field"
                placeholder={`${PROGRAM} — ${uploadDate}`}
              />
            </label>

            <input
              ref={fileInput}
              type="file"
              accept="audio/*,.mp3,.m4a,.wav,.aac"
              className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) void handleFile(f); e.target.value = ''; }}
            />
            <button
              onClick={() => fileInput.current?.click()}
              disabled={!!busy || capturing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A84C] text-[#1A1A2E] text-sm font-semibold hover:bg-[#E8C97A] disabled:opacity-60 transition-colors"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {busy || 'Choose audio file'}
            </button>
          </div>
        </div>
      </div>

      {missingToday && !loading && (
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-amber-50 border border-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800 leading-relaxed">
            There is no recording for today yet. If the morning broadcast has already finished,
            the scheduled recorder may have failed — check the workflow run, or upload the audio above.
          </p>
        </div>
      )}

      {/* Archive */}
      <div>
        <h3 className="font-display text-base font-bold text-[#1A1A2E] mb-1">Archive</h3>
        <p className="text-xs text-[#4A4A6A] mb-4">
          {loading ? 'Loading…' : `${rows.length} ${rows.length === 1 ? 'broadcast' : 'broadcasts'} stored`}
        </p>

        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map(i => <div key={i} className="h-16 rounded-xl bg-white border border-[#EEEAE4] animate-pulse" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="text-center py-14 bg-white rounded-xl border border-[#EEEAE4]">
            <RadioIcon className="w-8 h-8 text-[#C9A84C]/40 mx-auto mb-3" />
            <p className="text-[#1A1A2E] font-medium mb-1">No broadcasts stored yet</p>
            <p className="text-[#4A4A6A] text-sm">Record or upload one and it appears on the radio page.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {rows.map(row => (
              <div key={row.id} className="bg-white rounded-xl border border-[#EEEAE4] p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  {renaming === row.id ? (
                    <div className="flex gap-2">
                      <input
                        autoFocus
                        value={renameText}
                        onChange={e => setRenameText(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') void saveTitle(row); if (e.key === 'Escape') setRenaming(null); }}
                        className="input-field flex-1"
                      />
                      <button onClick={() => saveTitle(row)} className="p-2 rounded-lg text-green-600 hover:bg-green-50" aria-label="Save">
                        <Check className="w-4 h-4" />
                      </button>
                      <button onClick={() => setRenaming(null)} className="p-2 rounded-lg text-[#4A4A6A] hover:bg-[#F8F7F4]" aria-label="Cancel">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          row.is_published
                            ? 'bg-green-50 text-green-700 border border-green-200'
                            : 'bg-[#F8F7F4] text-[#4A4A6A] border border-[#E2E0DC]'
                        }`}>
                          {row.is_published ? 'Live' : 'Hidden'}
                        </span>
                        <span className="text-[11px] text-[#A8A6A0]">{prettyDate(row.broadcast_date)}</span>
                      </div>
                      <p className="font-medium text-[#1A1A2E] truncate">{row.title}</p>
                      <p className="text-xs text-[#A8A6A0]">
                        {hhmmss(row.duration_seconds)}
                        {row.file_size_bytes ? ` · ${mb(row.file_size_bytes)}` : ''}
                        {row.play_count ? ` · ${row.play_count} plays` : ''}
                      </p>
                    </>
                  )}
                </div>

                {renaming !== row.id && (
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <audio src={row.audio_url} controls preload="none" className="h-8 max-w-[200px] hidden sm:block" />
                    <button
                      onClick={() => togglePublish(row)}
                      title={row.is_published ? 'Hide from site' : 'Publish'}
                      className="p-2 rounded-lg text-[#4A4A6A] hover:text-[#1A1A2E] hover:bg-[#F8F7F4] transition-colors"
                    >
                      {row.is_published ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => { setRenaming(row.id!); setRenameText(row.title); }}
                      title="Rename"
                      className="p-2 rounded-lg text-[#4A4A6A] hover:text-[#1A1A2E] hover:bg-[#F8F7F4] transition-colors"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => remove(row)}
                      title="Delete"
                      className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminRadio;
