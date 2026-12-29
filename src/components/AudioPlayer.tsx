import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, Loader2 } from 'lucide-react';
import { formatTime } from '../lib/format';

const SPEEDS = [1, 1.25, 1.5, 1.75, 2];

interface AudioPlayerProps {
  src: string;
  /** Shown under the controls. */
  title?: string;
  /** Used before metadata loads so the duration does not flicker. */
  fallbackDuration?: number | null;
  /** Fires once, the first time playback actually starts. */
  onFirstPlay?: () => void;
  autoPlay?: boolean;
  /** 'dark' sits on the deep navy sections, 'light' on white cards. */
  tone?: 'dark' | 'light';
  className?: string;
}

/**
 * Audio player used by the podcast pages. Deliberately plain: one row of
 * controls, a real scrub bar with a buffered track behind it, and the
 * skip offsets listeners expect (back 15, forward 30).
 */
const AudioPlayer: React.FC<AudioPlayerProps> = ({
  src,
  title,
  fallbackDuration = null,
  onFirstPlay,
  autoPlay = false,
  tone = 'dark',
  className = '',
}) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const firedFirstPlay = useRef(false);
  const scrubbing = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState<number | null>(fallbackDuration);
  const [buffered, setBuffered] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [failed, setFailed] = useState(false);

  const dark = tone === 'dark';

  // A new source means a clean slate.
  useEffect(() => {
    setCurrent(0);
    setBuffered(0);
    setFailed(false);
    setDuration(fallbackDuration);
    firedFirstPlay.current = false;
  }, [src, fallbackDuration]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) el.playbackRate = speed;
  }, [speed, src]);

  const handleTime = useCallback(() => {
    const el = audioRef.current;
    if (!el || scrubbing.current) return;
    setCurrent(el.currentTime);
    if (el.buffered.length > 0) {
      setBuffered(el.buffered.end(el.buffered.length - 1));
    }
  }, []);

  const handleMeta = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
  }, []);

  const toggle = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => setFailed(true));
    } else {
      el.pause();
    }
  }, []);

  const nudge = useCallback((seconds: number) => {
    const el = audioRef.current;
    if (!el) return;
    const max = duration ?? el.duration;
    const next = el.currentTime + seconds;
    el.currentTime = Math.max(0, isFinite(max) ? Math.min(next, max) : next);
    setCurrent(el.currentTime);
  }, [duration]);

  const seekTo = useCallback((value: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = value;
    setCurrent(value);
  }, []);

  const onPlay = () => {
    setPlaying(true);
    if (!firedFirstPlay.current) {
      firedFirstPlay.current = true;
      onFirstPlay?.();
    }
  };

  const total = duration ?? 0;
  const pct = total > 0 ? Math.min(100, (current / total) * 100) : 0;
  const bufPct = total > 0 ? Math.min(100, (buffered / total) * 100) : 0;

  const iconBtn = dark
    ? 'text-white/55 hover:text-white hover:bg-white/10'
    : 'text-[#4A4A6A] hover:text-[#1A1A2E] hover:bg-[#1A1A2E]/5';
  const timeText = dark ? 'text-white/45' : 'text-[#4A4A6A]';

  return (
    <div className={className}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        autoPlay={autoPlay}
        onPlay={onPlay}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setCurrent(0); }}
        onTimeUpdate={handleTime}
        onProgress={handleTime}
        onLoadedMetadata={handleMeta}
        onDurationChange={handleMeta}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onError={() => { setFailed(true); setPlaying(false); }}
      />

      {/* Scrub bar */}
      <div className="relative h-1.5 w-full mb-2 group">
        <div className={`absolute inset-0 rounded-full ${dark ? 'bg-white/10' : 'bg-[#1A1A2E]/10'}`} />
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${dark ? 'bg-white/15' : 'bg-[#1A1A2E]/15'}`}
          style={{ width: `${bufPct}%` }}
        />
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[#C9A84C]"
          style={{ width: `${pct}%` }}
        />
        <div
          className="absolute top-1/2 w-3 h-3 -mt-1.5 -ml-1.5 rounded-full bg-[#C9A84C] shadow opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
          style={{ left: `${pct}%` }}
        />
        <input
          type="range"
          min={0}
          max={total || 0}
          step={0.1}
          value={current}
          disabled={!total}
          aria-label="Seek"
          onPointerDown={() => { scrubbing.current = true; }}
          onPointerUp={() => { scrubbing.current = false; }}
          onChange={(e) => {
            const v = Number(e.target.value);
            setCurrent(v);
            if (!scrubbing.current) seekTo(v);
          }}
          onMouseUp={(e) => seekTo(Number((e.target as HTMLInputElement).value))}
          onTouchEnd={(e) => seekTo(Number((e.target as HTMLInputElement).value))}
          onKeyUp={(e) => seekTo(Number((e.target as HTMLInputElement).value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
        />
      </div>

      <div className={`flex items-center justify-between text-xs font-mono mb-4 ${timeText}`}>
        <span>{formatTime(current)}</span>
        <span>{formatTime(duration)}</span>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={() => nudge(-15)}
          aria-label="Back 15 seconds"
          className={`relative p-2 rounded-lg transition-colors ${iconBtn}`}
        >
          <RotateCcw className="w-5 h-5" />
          <span className="absolute inset-0 flex items-center justify-center text-[8px] font-semibold pt-0.5">15</span>
        </button>

        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? 'Pause' : 'Play'}
          className="w-12 h-12 rounded-full bg-[#C9A84C] text-[#1A1A2E] flex items-center justify-center hover:bg-[#E8C97A] transition-colors flex-shrink-0"
        >
          {waiting
            ? <Loader2 className="w-5 h-5 animate-spin" />
            : playing
              ? <Pause className="w-5 h-5" />
              : <Play className="w-5 h-5 ml-0.5" />}
        </button>

        <button
          type="button"
          onClick={() => nudge(30)}
          aria-label="Forward 30 seconds"
          className={`relative p-2 rounded-lg transition-colors ${iconBtn}`}
        >
          <RotateCw className="w-5 h-5" />
          <span className="absolute inset-0 flex items-center justify-center text-[8px] font-semibold pt-0.5">30</span>
        </button>

        <button
          type="button"
          onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
          aria-label={`Playback speed ${speed} times`}
          className={`ml-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold tabular-nums transition-colors ${iconBtn}`}
        >
          {speed}&times;
        </button>

        <div className="hidden sm:flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={() => {
              const el = audioRef.current;
              if (!el) return;
              el.muted = !el.muted;
              setMuted(el.muted);
            }}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className={`p-2 rounded-lg transition-colors ${iconBtn}`}
          >
            {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            aria-label="Volume"
            onChange={(e) => {
              const v = Number(e.target.value);
              const el = audioRef.current;
              setVolume(v);
              setMuted(v === 0);
              if (el) { el.volume = v; el.muted = v === 0; }
            }}
            className="w-20 accent-[#C9A84C] cursor-pointer"
          />
        </div>
      </div>

      {title && (
        <p className={`mt-3 text-xs truncate ${dark ? 'text-white/40' : 'text-[#4A4A6A]'}`}>{title}</p>
      )}

      {failed && (
        <p className="mt-3 text-xs text-red-400">
          This audio could not be loaded. Try again, or refresh the page.
        </p>
      )}
    </div>
  );
};

export default AudioPlayer;
