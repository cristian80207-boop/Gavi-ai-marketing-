import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Monitor, Pause, Play, RotateCcw, Smartphone, Volume2, VolumeX } from 'lucide-react';
import type { WorkspaceDoc } from '../types/marketing';

interface RichMediaPreviewPlayerProps {
  title: string;
  body: string;
  cta?: string;
  channel: string;
  format: string;
  durationSec?: number;
  workspace: WorkspaceDoc | null;
}

interface ScriptBeat {
  startSec: number;
  endSec: number;
  label: string;
  text: string;
}

function parseTimeSec(raw: string): number {
  const parts = raw.split(':').map(Number);
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

function parseScriptBeats(body: string, fallbackDuration = 45): ScriptBeat[] {
  const lines = body
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const beats: ScriptBeat[] = [];
  const regex = /^\[(\d+:\d+)\s*-\s*(\d+:\d+)\s+([^\]]+)\]\s*(.*)$/;

  for (const line of lines) {
    const match = line.match(regex);
    if (match) {
      const startSec = parseTimeSec(match[1]);
      const endSec = Math.max(startSec + 2, parseTimeSec(match[2]));
      beats.push({
        startSec,
        endSec,
        label: match[3].trim(),
        text: match[4].trim() || match[3].trim(),
      });
    }
  }

  if (beats.length > 0) {
    return beats;
  }

  // Segment non-timestamped text evenly across fallbackDuration
  const chunks = lines.length > 0 ? lines.slice(0, 4) : [body.slice(0, 180) || 'Campaign Preview'];
  const step = Math.max(4, Math.floor(fallbackDuration / chunks.length));
  return chunks.map((text, idx) => ({
    startSec: idx * step,
    endSec: (idx + 1) * step,
    label: idx === 0 ? 'HOOK' : idx === chunks.length - 1 ? 'CTA' : `SCENE ${idx + 1}`,
    text,
  }));
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 6);
}

export const RichMediaPreviewPlayer: React.FC<RichMediaPreviewPlayerProps> = ({
  title,
  body,
  cta,
  channel,
  format,
  durationSec = 45,
  workspace,
}) => {
  const beats = useMemo(() => parseScriptBeats(body, durationSec), [body, durationSec]);
  const totalDuration = useMemo(
    () => Math.max(12, beats[beats.length - 1]?.endSec ?? durationSec),
    [beats, durationSec]
  );

  const isVerticalDefault =
    channel === 'TikTok' || channel === 'Instagram' || format.toLowerCase().includes('short');

  const [aspect, setAspect] = useState<'9:16' | '16:9'>(isVerticalDefault ? '9:16' : '16:9');
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastSpokenBeatRef = useRef<number>(-1);

  const primaryColor = workspace?.brandPrimaryColor || '#0F172A';
  const accentColor = workspace?.brandAccentColor || '#1D4ED8';
  const brandName = workspace?.companyName || 'Gavi AI Marketing LLC';

  const activeBeatIdx = useMemo(() => {
    const idx = beats.findIndex((b) => currentTime >= b.startSec && currentTime < b.endSec);
    return idx >= 0 ? idx : beats.length - 1;
  }, [beats, currentTime]);

  const activeBeat = beats[activeBeatIdx] ?? beats[0];

  // Reset when deliverable changes
  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    lastSpokenBeatRef.current = -1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [title, body]);

  // Playback timer
  useEffect(() => {
    if (!playing) return;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setPlaying(false);
          return totalDuration;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, totalDuration]);

  // Optional Voiceover Web Speech playback synced per scene beat
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!playing || !voiceEnabled) {
      window.speechSynthesis.cancel();
      return;
    }
    if (lastSpokenBeatRef.current !== activeBeatIdx && activeBeat) {
      lastSpokenBeatRef.current = activeBeatIdx;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(activeBeat.text);
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    }
  }, [playing, voiceEnabled, activeBeatIdx, activeBeat]);

  // Render live interactive Canvas frame
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = aspect === '9:16' ? 320 : 560;
    const height = aspect === '9:16' ? 500 : 315;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    // Background gradient using client Brand Kit colors
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, primaryColor);
    grad.addColorStop(1, '#020617');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle geometric accent bar
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, width, 6);

    // Subtle motion grid lines
    const waveOffset = (currentTime * 28) % 40;
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = -40 + waveOffset; x < width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Header brand + channel
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText(`${brandName.toUpperCase()}  ·  ${channel.toUpperCase()}`, 22, 34);

    // Scene Beat Pill-free rectangular tag
    const beatLabel = activeBeat ? activeBeat.label : 'SCENE';
    ctx.fillStyle = accentColor;
    ctx.fillRect(22, 50, Math.min(width - 44, beatLabel.length * 8 + 24), 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText(beatLabel, 32, 65);

    // Main title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = aspect === '9:16' ? '700 17px sans-serif' : '700 18px sans-serif';
    const titleLines = wrapCanvasText(ctx, title, width - 44).slice(0, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, 22, 102 + idx * 24);
    });

    // Active scene kinetic caption box
    const captionY = aspect === '9:16' ? 185 : 152;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    const boxH = aspect === '9:16' ? 190 : 102;
    ctx.fillRect(22, captionY, width - 44, boxH);
    ctx.strokeRect(22, captionY, width - 44, boxH);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '500 13.5px sans-serif';
    const captionLines = wrapCanvasText(ctx, activeBeat?.text || body, width - 72);
    captionLines.forEach((line, idx) => {
      ctx.fillText(line, 36, captionY + 28 + idx * 22);
    });

    // CTA Lower-Third
    if (cta) {
      const ctaY = height - 54;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(22, ctaY, width - 44, 30);
      ctx.fillStyle = primaryColor;
      ctx.font = '700 11.5px sans-serif';
      ctx.fillText(`CTA: ${cta.slice(0, 52)}`, 32, ctaY + 19);
    }

    // Audio waveform visualizer footer bar
    const progress = Math.min(1, currentTime / totalDuration);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(22, height - 14, width - 44, 4);
    ctx.fillStyle = accentColor;
    ctx.fillRect(22, height - 14, (width - 44) * progress, 4);
  }, [aspect, currentTime, totalDuration, activeBeat, title, body, cta, brandName, channel, primaryColor, accentColor]);

  const togglePlay = () => {
    if (currentTime >= totalDuration) {
      setCurrentTime(0);
      lastSpokenBeatRef.current = -1;
    }
    setPlaying((p) => !p);
  };

  const formatClock = (sec: number) => {
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="border border-slate-200 rounded-xl bg-slate-950 text-slate-100 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="text-xs font-mono text-slate-300">
          Playable Rich Media Preview · {format}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAspect('9:16')}
            className={`px-2 py-1 text-[11px] font-mono rounded border inline-flex items-center gap-1 cursor-pointer ${
              aspect === '9:16'
                ? 'bg-blue-700 text-white border-blue-600'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
          >
            <Smartphone className="w-3 h-3" />
            <span>9:16</span>
          </button>
          <button
            type="button"
            onClick={() => setAspect('16:9')}
            className={`px-2 py-1 text-[11px] font-mono rounded border inline-flex items-center gap-1 cursor-pointer ${
              aspect === '16:9'
                ? 'bg-blue-700 text-white border-blue-600'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
          >
            <Monitor className="w-3 h-3" />
            <span>16:9</span>
          </button>
        </div>
      </div>

      <div className="flex justify-center">
        <canvas
          ref={canvasRef}
          className="rounded-lg border border-slate-800 max-w-full h-auto"
        />
      </div>

      {/* Transport & Scrubber */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-600 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setCurrentTime(0);
              lastSpokenBeatRef.current = -1;
            }}
            className="p-1.5 text-slate-300 bg-slate-900 border border-slate-800 rounded-md hover:text-white cursor-pointer"
            title="Reset preview"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <input
            type="range"
            min={0}
            max={totalDuration}
            step={0.5}
            value={currentTime}
            onChange={(e) => {
              lastSpokenBeatRef.current = -1;
              setCurrentTime(Number(e.target.value));
            }}
            className="flex-1 accent-blue-600 cursor-pointer"
            aria-label="Media preview timeline"
          />

          <span className="text-xs font-mono tabular-nums text-slate-300 whitespace-nowrap">
            {formatClock(currentTime)} / {formatClock(totalDuration)}
          </span>

          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            className={`p-1.5 rounded-md border cursor-pointer ${
              voiceEnabled
                ? 'bg-emerald-700 text-white border-emerald-600'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
            title={voiceEnabled ? 'Mute AI Voiceover Preview' : 'Enable Browser Voiceover Preview'}
          >
            {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Scene Beat Markers */}
        <div className="flex flex-wrap gap-1.5">
          {beats.map((b, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                lastSpokenBeatRef.current = -1;
                setCurrentTime(b.startSec);
              }}
              className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded border cursor-pointer ${
                idx === activeBeatIdx
                  ? 'bg-slate-800 text-white border-blue-500'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {formatClock(b.startSec)} {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
