import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { getAuthHeaders } from '../lib/authHeaders';

interface ProtectedVideoPlayerProps {
  videoId: string;
  title: string;
  durationLabel?: string;
  viewerLabel: string;
  canViewVideos: boolean;
  watermarkEnabled: boolean;
  vaultEnabled: boolean;
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const ProtectedVideoPlayer: React.FC<ProtectedVideoPlayerProps> = ({
  videoId,
  title,
  durationLabel,
  viewerLabel,
  canViewVideos,
  watermarkEnabled,
  vaultEnabled,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!vaultEnabled || !canViewVideos || !videoId) {
      setStreamUrl(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    getAuthHeaders({ 'Content-Type': 'application/json' })
      .then((headers) =>
        fetch('/api/videos/token', {
          method: 'POST',
          headers,
          credentials: 'same-origin',
          body: JSON.stringify({ videoId, canViewVideos }),
        })
      )
      .then(async (resp) => {
        const data = await resp.json().catch(() => ({}));
        if (cancelled) return;
        if (!resp.ok || !data.streamUrl) {
          setError(data.error || 'Unable to unlock protected video stream.');
          setStreamUrl(null);
          return;
        }
        setStreamUrl(String(data.streamUrl));
      })
      .catch(() => {
        if (!cancelled) {
          setError('Network error while connecting to protected video vault.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [videoId, canViewVideos, vaultEnabled]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const togglePlay = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      await video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const next = Number(e.target.value);
    video.currentTime = next;
    setCurrentTime(next);
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement === containerRef.current) {
      await document.exitFullscreen().catch(() => undefined);
    } else {
      await containerRef.current.requestFullscreen?.().catch(() => undefined);
    }
  };

  if (!vaultEnabled) {
    return (
      <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-5 text-sm text-amber-900 dark:text-amber-200 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-semibold">Video Course Vault paused</p>
          <p className="mt-1 text-xs opacity-90">
            An administrator has disabled the Protected Video Vault addon in Settings & Addons.
          </p>
        </div>
      </div>
    );
  }

  if (!canViewVideos) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-5 text-sm text-red-900 dark:text-red-200 flex items-start gap-3">
        <Lock className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-semibold">Video streaming restricted on your profile</p>
          <p className="mt-1 text-xs opacity-90">
            Your administrator disabled video course playback for this profile. Written lesson guides remain accessible.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#050811] text-white select-none"
    >
      <div className="relative aspect-video bg-black flex items-center justify-center">
        {loading ? (
          <div className="text-center space-y-2">
            <div className="w-7 h-7 mx-auto rounded-full border-2 border-[#3B5BDB] border-t-transparent animate-spin" />
            <p className="text-xs text-slate-300">Unlocking protected course stream…</p>
          </div>
        ) : error || !streamUrl ? (
          <div className="p-6 text-center space-y-2">
            <Lock className="w-6 h-6 text-amber-400 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold">{title}</p>
            <p className="text-xs text-slate-400">{error || 'Stream unavailable.'}</p>
          </div>
        ) : (
          <video
            ref={videoRef}
            src={streamUrl}
            playsInline
            preload="metadata"
            controlsList="nodownload noplaybackrate"
            disablePictureInPicture
            disableRemotePlayback
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => void togglePlay()}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            className="w-full h-full object-contain cursor-pointer"
          />
        )}

        {/* Dynamic watermark overlaid inside video frame and fullscreen */}
        {watermarkEnabled && streamUrl && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4"
          >
            <div className="flex items-center justify-between text-[10px] font-mono text-white/35">
              <span>{viewerLabel}</span>
              <span>STREAM ONLY · NO DOWNLOAD</span>
            </div>
            <div className="self-center text-[11px] font-mono tracking-wider text-white/20 -rotate-6">
              {viewerLabel} · SteamHub Protected Course
            </div>
            <div className="flex justify-end text-[10px] font-mono text-white/30">
              {durationLabel ? `${durationLabel} · ` : ''}Protected Stream
            </div>
          </div>
        )}
      </div>

      {/* Custom non-download player controls */}
      <div className="px-3.5 py-2.5 bg-[#0F172A] border-t border-slate-800 flex items-center gap-3">
        <button
          type="button"
          onClick={() => void togglePlay()}
          disabled={!streamUrl}
          aria-label={playing ? 'Pause video' : 'Play video'}
          className="p-1.5 rounded-md bg-[#3B5BDB] hover:bg-[#324FC4] text-white disabled:opacity-40 cursor-pointer"
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
        </button>

        <span className="text-[11px] font-mono tabular-nums text-slate-300 whitespace-nowrap">
          {formatSeconds(currentTime)} / {formatSeconds(duration)}
        </span>

        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(currentTime, duration || 0)}
          onChange={handleSeek}
          disabled={!streamUrl || !duration}
          aria-label="Seek video timeline"
          className="flex-1 accent-[#3B5BDB] cursor-pointer"
        />

        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 whitespace-nowrap">
          <Lock className="w-3 h-3 text-emerald-400" aria-hidden="true" />
          Download disabled
        </span>

        <button
          type="button"
          onClick={toggleMute}
          disabled={!streamUrl}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="p-1.5 rounded-md border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="p-1.5 rounded-md border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};
