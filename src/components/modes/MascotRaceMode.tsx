import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import type { Participant, PendingWinnerReveal, Prize } from '../../types';
import { cryptoRandomFloat, pickWeightedBatch } from '../../utils/random';
import { playWhistle } from '../../utils/sound';

type RaceStyle = 'duck' | 'horse' | 'rocket' | 'car';

const STYLE_META: Record<
  RaceStyle,
  { label: string; emoji: string; trackA: string; trackB: string; text: string }
> = {
  duck: { label: '🦆 Đua vịt', emoji: '🦆', trackA: '#0E78A8', trackB: '#0C6B97', text: '#FFFFFF' },
  horse: { label: '🐎 Đua ngựa', emoji: '🐎', trackA: '#2D6A4F', trackB: '#255B43', text: '#FFFBF2' },
  rocket: { label: '🚀 Phi thuyền', emoji: '🚀', trackA: '#131C30', trackB: '#18243E', text: '#F8F4EA' },
  car: { label: '🏎️ Xe đua', emoji: '🏎️', trackA: '#333C4A', trackB: '#2B3340', text: '#FFFFFF' },
};

interface Racer {
  participant: Participant;
  rank: number; // 0 = winner
  waveA: number;
  waveB: number;
  phase: number;
  progress: number;
}

interface MascotRaceModeProps {
  activeParticipants: Participant[];
  selectedPrize: Prize | null;
  onWinnerPicked: (reveal: PendingWinnerReveal) => void;
  triggerCount: number;
  modalOpen: boolean;
  notify: (msg: string) => void;
}

export const MascotRaceMode: React.FC<MascotRaceModeProps> = ({
  activeParticipants,
  selectedPrize,
  onWinnerPicked,
  triggerCount,
  modalOpen,
  notify,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const racersRef = useRef<Racer[]>([]);
  const lastTriggerRef = useRef(triggerCount);

  const [style, setStyle] = useState<RaceStyle>('duck');
  const [durationSec, setDurationSec] = useState<number>(8);
  const [podiumCount, setPodiumCount] = useState<1 | 3>(1);
  const [isRacing, setIsRacing] = useState(false);
  const [leaderNames, setLeaderNames] = useState<string[]>([]);
  const [heatSize, setHeatSize] = useState(0);
  const [size, setSize] = useState({ w: 860, h: 420 });

  const prepareRacers = useCallback(() => {
    const cap = Math.min(16, activeParticipants.length);
    const heat = pickWeightedBatch(activeParticipants, cap);
    setHeatSize(cap);
    const built: Racer[] = heat.map((p, idx) => ({
      participant: p,
      rank: idx, // heat[0] is cryptographically chosen winner, heat[1] 2nd, etc.
      waveA: 0.04 + cryptoRandomFloat() * 0.07,
      waveB: 0.02 + cryptoRandomFloat() * 0.05,
      phase: cryptoRandomFloat() * Math.PI * 2,
      progress: 0,
    }));
    // Shuffle display lanes visually so winner isn't always lane 1
    for (let i = built.length - 1; i > 0; i--) {
      const j = Math.floor(cryptoRandomFloat() * (i + 1));
      const tmp = built[i];
      built[i] = built[j];
      built[j] = tmp;
    }
    racersRef.current = built;
    setLeaderNames([]);
  }, [activeParticipants]);

  const drawFrame = useCallback(
    (progressTime = 0) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, size.w);
      const h = Math.max(260, size.h);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const meta = STYLE_META[style];
      const racers = racersRef.current;
      const lanes = Math.max(1, racers.length);
      const laneH = h / lanes;
      const startX = 48;
      const finishX = w - 62;
      const trackLen = Math.max(120, finishX - startX);

      // Draw lanes
      for (let i = 0; i < lanes; i++) {
        ctx.fillStyle = i % 2 === 0 ? meta.trackA : meta.trackB;
        ctx.fillRect(0, i * laneH, w, laneH);
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, i * laneH);
        ctx.lineTo(w, i * laneH);
        ctx.stroke();

        // Decorative ripples / dashes
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        const offset = (progressTime * 180 + i * 37) % 80;
        for (let dx = -80; dx < w + 80; dx += 80) {
          ctx.fillRect(dx - offset, i * laneH + laneH * 0.5 - 1, 24, 2);
        }
      }

      // Checkered finish line
      const sq = 10;
      for (let y = 0; y < h; y += sq) {
        for (let col = 0; col < 2; col++) {
          ctx.fillStyle = (Math.floor(y / sq) + col) % 2 === 0 ? '#FFFFFF' : '#161E2E';
          ctx.fillRect(finishX + col * sq, y, sq, sq);
        }
      }

      // Start gate line
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, 0);
      ctx.lineTo(startX, h);
      ctx.stroke();

      // Racers
      const fontSize = Math.max(11, Math.min(14, laneH * 0.42));
      const emojiSize = Math.max(16, Math.min(28, laneH * 0.72));

      racers.forEach((r, idx) => {
        const y = idx * laneH + laneH / 2;
        const x = startX + r.progress * trackLen;

        // Name pill behind/beside racer
        ctx.font = `700 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = meta.text;
        const shortName =
          r.participant.name.length > 18
            ? `${r.participant.name.slice(0, 17)}…`
            : r.participant.name;
        const labelX = r.progress > 0.58 ? x - ctx.measureText(shortName).width - 24 : x + 22;
        ctx.fillText(shortName, Math.max(8, labelX), y);

        // Lane number
        ctx.font = `700 10px "JetBrains Mono", monospace`;
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillText(`${idx + 1}`, 12, y);

        // Emoji flipped horizontally for duck/horse/car so they face right toward finish
        ctx.save();
        ctx.translate(x, y + Math.sin(progressTime * 16 + r.phase) * (isRacing ? 2.5 : 0));
        ctx.font = `${emojiSize}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (style === 'duck' || style === 'horse' || style === 'car') {
          ctx.scale(-1, 1);
        }
        ctx.fillText(meta.emoji, 0, 0);
        ctx.restore();
      });

      ctx.restore();
    },
    [isRacing, size, style]
  );

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 120 && rect.height > 120) {
        setSize({ w: Math.floor(rect.width), h: Math.floor(rect.height) });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!isRacing && racersRef.current.length === 0) {
      prepareRacers();
    }
    drawFrame(0);
  }, [activeParticipants, drawFrame, isRacing, prepareRacers]);

  const startRace = useCallback(() => {
    if (isRacing || modalOpen) return;
    if (activeParticipants.length === 0) {
      notify('Không còn người tham gia để đua.');
      return;
    }

    prepareRacers();
    playWhistle();
    setIsRacing(true);

    const racers = racersRef.current;
    const durationMs = durationSec * 1000;
    const startTime = performance.now();
    let lastLeaderUpdate = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      // Smooth final gap proportional to true fair rank (winner reaches 1.0 first)
      const rankSpacing = 0.032;

      for (const r of racers) {
        const finalTarget = Math.max(0.62, 1 - r.rank * rankSpacing);
        const chaosFade = t < 0.85 ? 1 : (1 - t) / 0.15;
        const wave =
          (Math.sin(t * Math.PI * 5 + r.phase) * r.waveA +
            Math.cos(t * Math.PI * 9 + r.phase * 1.4) * r.waveB) *
          chaosFade *
          Math.sin(t * Math.PI);
        const rawProg = t * finalTarget + wave;
        r.progress = Math.max(0, Math.min(1, t >= 1 ? finalTarget : rawProg));
      }

      drawFrame(t * durationSec);

      if (now - lastLeaderUpdate > 140) {
        lastLeaderUpdate = now;
        const sorted = [...racers].sort((a, b) => b.progress - a.progress);
        setLeaderNames(sorted.slice(0, 3).map((r) => r.participant.name));
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        setIsRacing(false);
        const sortedByRank = [...racers].sort((a, b) => a.rank - b.rank);
        const top = sortedByRank.slice(0, Math.min(podiumCount, sortedByRank.length));
        setLeaderNames(sortedByRank.slice(0, 3).map((r) => r.participant.name));
        onWinnerPicked({
          mode: 'race',
          prizeId: selectedPrize?.id,
          prizeName: selectedPrize
            ? `${selectedPrize.tier ? `${selectedPrize.tier} — ` : ''}${selectedPrize.name}`
            : `Vô địch ${STYLE_META[style].label}`,
          winners: top.map((r) => r.participant),
          subtitle: podiumCount === 3 ? 'Top 3 về đích đầu tiên!' : 'Quán quân đường đua!',
        });
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [
    activeParticipants,
    drawFrame,
    durationSec,
    isRacing,
    modalOpen,
    notify,
    onWinnerPicked,
    podiumCount,
    prepareRacers,
    selectedPrize,
    style,
  ]);

  useEffect(() => {
    if (triggerCount !== lastTriggerRef.current) {
      lastTriggerRef.current = triggerCount;
      startRace();
    }
  }, [triggerCount, startRace]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (activeParticipants.length === 0) {
    return (
      <div className="empty-state">
        <h3>Chưa có tay đua nào</h3>
        <p>Thêm người hoặc bấm <strong>Khôi phục tất cả</strong> trong bảng bên phải.</p>
      </div>
    );
  }

  return (
    <div className="mode-container">
      <div className="mode-toolbar">
        <div className="mode-toolbar-group">
          <div className="segmented" role="group" aria-label="Loại đường đua">
            {(Object.keys(STYLE_META) as RaceStyle[]).map((k) => (
              <button
                key={k}
                id={`race-style-${k}`}
                type="button"
                className={style === k ? 'active' : ''}
                disabled={isRacing}
                onClick={() => setStyle(k)}
              >
                {STYLE_META[k].label}
              </button>
            ))}
          </div>
        </div>

        <div className="mode-toolbar-group">
          <div className="segmented" role="group" aria-label="Thời lượng đua">
            {[8, 12, 16].map((sec) => (
              <button
                key={sec}
                type="button"
                className={durationSec === sec ? 'active' : ''}
                disabled={isRacing}
                onClick={() => setDurationSec(sec)}
              >
                {sec}s
              </button>
            ))}
          </div>
          <div className="segmented" role="group" aria-label="Chọn hạng về đích">
            <button
              type="button"
              className={podiumCount === 1 ? 'active' : ''}
              disabled={isRacing}
              onClick={() => setPodiumCount(1)}
            >
              Top 1
            </button>
            <button
              type="button"
              className={podiumCount === 3 ? 'active' : ''}
              disabled={isRacing}
              onClick={() => setPodiumCount(3)}
            >
              Top 3
            </button>
          </div>
        </div>
      </div>

      <div className="race-stage">
        <div className="race-live-bar">
          {leaderNames.length > 0 ? (
            leaderNames.map((name, idx) => (
              <span key={`${idx}-${name}`} className={`rank-pill ${idx === 0 ? 'first' : ''}`}>
                {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'} {name}
              </span>
            ))
          ) : (
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)', fontWeight: 600 }}>
              {activeParticipants.length > 16
                ? `Lượt đua chọn ngẫu nhiên công bằng 16/${activeParticipants.length} người`
                : `Đang xếp hàng ${heatSize || Math.min(16, activeParticipants.length)} tay đua sẵn sàng`}
            </span>
          )}
        </div>

        <div ref={wrapRef} className="race-canvas-wrap">
          <canvas ref={canvasRef} className="race-canvas" />
        </div>

        <div className="slot-result-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={isRacing}
            onClick={() => {
              prepareRacers();
              drawFrame(0);
            }}
          >
            <RotateCcw size={16} /> Xếp lại vạch xuất phát
          </button>
          <button
            id="btn-race-start"
            type="button"
            className="btn btn-primary btn-lg"
            disabled={isRacing}
            onClick={startRace}
          >
            <Play size={18} />
            {isRacing ? 'Đang đua gay cấn...' : 'Xuất phát!'}
          </button>
        </div>
      </div>
    </div>
  );
};
