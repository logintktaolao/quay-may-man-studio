import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, AlertCircle } from 'lucide-react';
import type { Participant, PendingWinnerReveal, Prize, ThemeId } from '../../types';
import { cryptoRandomFloat, pickWeightedOne } from '../../utils/random';
import { playTick } from '../../utils/sound';

const TAU = Math.PI * 2;
const POINTER_ANGLE = -Math.PI / 2;

const WHEEL_PALETTES: Record<ThemeId, Array<{ bg: string; fg: string }>> = {
  office: [
    { bg: '#0D7A5F', fg: '#FFFFFF' },
    { bg: '#EFECE5', fg: '#161E2E' },
    { bg: '#D95D39', fg: '#FFFFFF' },
    { bg: '#1E3A5F', fg: '#FFFFFF' },
    { bg: '#E5B85B', fg: '#161E2E' },
    { bg: '#2C987C', fg: '#FFFFFF' },
  ],
  gala: [
    { bg: '#1B253A', fg: '#F8F4EA' },
    { bg: '#C88D2E', fg: '#101520' },
    { bg: '#101828', fg: '#E5B85B' },
    { bg: '#E5B85B', fg: '#101520' },
    { bg: '#25334F', fg: '#F8F4EA' },
    { bg: '#9C6C22', fg: '#FFF8EB' },
  ],
  tet: [
    { bg: '#B91C28', fg: '#FFF6E5' },
    { bg: '#F4B942', fg: '#5E0D17' },
    { bg: '#8E111C', fg: '#FFD97D' },
    { bg: '#D94E2A', fg: '#FFF6E5' },
    { bg: '#FFF0CC', fg: '#6B0E18' },
    { bg: '#A51824', fg: '#FFF6E5' },
  ],
  teambuilding: [
    { bg: '#0B74B8', fg: '#FFFFFF' },
    { bg: '#F2A516', fg: '#0F2942' },
    { bg: '#F25C3B', fg: '#FFFFFF' },
    { bg: '#0E8A6D', fg: '#FFFFFF' },
    { bg: '#E6EFF6', fg: '#0F2942' },
    { bg: '#1E4E79', fg: '#FFFFFF' },
  ],
};

interface WheelModeProps {
  activeParticipants: Participant[];
  selectedPrize: Prize | null;
  theme: ThemeId;
  spinDurationSec: number;
  onSpinDurationChange: (sec: number) => void;
  onWinnerPicked: (reveal: PendingWinnerReveal) => void;
  triggerCount: number;
  modalOpen: boolean;
  notify: (msg: string) => void;
}

interface Wedge {
  participant: Participant;
  start: number;
  span: number;
  end: number;
}

function getCssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export const WheelMode: React.FC<WheelModeProps> = ({
  activeParticipants,
  selectedPrize,
  theme,
  spinDurationSec,
  onSpinDurationChange,
  onWinnerPicked,
  triggerCount,
  modalOpen,
  notify,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotationRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTriggerRef = useRef(triggerCount);
  const lastWedgeRef = useRef(-1);
  const kickTimerRef = useRef<number | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [pointerKick, setPointerKick] = useState(false);
  const [pointerName, setPointerName] = useState<string>('');
  const [canvasSize, setCanvasSize] = useState(480);

  const wedges: Wedge[] = useMemo(() => {
    if (activeParticipants.length === 0) return [];
    const totalWeight = activeParticipants.reduce(
      (sum, p) => sum + Math.max(0.01, Number(p.weight) || 1),
      0
    );
    let cursor = 0;
    return activeParticipants.map((p) => {
      const span = (Math.max(0.01, Number(p.weight) || 1) / totalWeight) * TAU;
      const start = cursor;
      cursor += span;
      return { participant: p, start, span, end: cursor };
    });
  }, [activeParticipants]);

  const findWedgeAtPointer = useCallback(
    (rotation: number): number => {
      if (wedges.length === 0) return -1;
      const localAngle = (((POINTER_ANGLE - rotation) % TAU) + TAU) % TAU;
      for (let i = 0; i < wedges.length; i++) {
        if (localAngle >= wedges[i].start && localAngle < wedges[i].end) {
          return i;
        }
      }
      return wedges.length - 1;
    },
    [wedges]
  );

  const drawWheel = useCallback(
    (rotation: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = Math.max(240, canvasSize);
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const rimThickness = Math.max(12, size * 0.032);
      const radius = size / 2 - rimThickness - 6;

      const rimColor = getCssVar('--wheel-rim', '#161E2E');
      const pegColor = getCssVar('--wheel-peg', '#F5E6C4');
      const palette = WHEEL_PALETTES[theme];

      // Subtle outer drop ring
      ctx.beginPath();
      ctx.arc(cx, cy, radius + rimThickness, 0, TAU);
      ctx.fillStyle = rimColor;
      ctx.shadowColor = 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      ctx.fill();
      ctx.shadowColor = 'transparent';

      // Draw wedges rotated by current rotation
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotation);

      wedges.forEach((w, idx) => {
        const swatch = palette[idx % palette.length];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, w.start, w.end);
        ctx.closePath();
        ctx.fillStyle = swatch.bg;
        ctx.fill();
        ctx.lineWidth = wedges.length > 30 ? 0.8 : 1.6;
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.stroke();

        // Draw label when slice is wide enough
        if (w.span > 0.085) {
          ctx.save();
          ctx.rotate(w.start + w.span / 2);
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = swatch.fg;
          const fontSize = Math.max(
            9.5,
            Math.min(13.5, radius * 0.072, radius * Math.sin(w.span / 2) * 1.12)
          );
          ctx.font = `700 ${fontSize.toFixed(1)}px "Be Vietnam Pro", system-ui, sans-serif`;
          const maxChars = wedges.length > 26 ? 13 : wedges.length > 16 ? 18 : 22;
          const raw = w.participant.name;
          const label = raw.length > maxChars ? `${raw.slice(0, maxChars - 1)}…` : raw;
          ctx.fillText(label, radius - 10, 0);
          ctx.restore();
        }
      });

      ctx.restore();

      // Inner subtle ring
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TAU);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.stroke();

      // Outer rim pegs
      const pegCount = Math.min(36, Math.max(12, wedges.length));
      for (let i = 0; i < pegCount; i++) {
        const angle = (i / pegCount) * TAU + rotation;
        const px = cx + Math.cos(angle) * (radius + rimThickness / 2);
        const py = cy + Math.sin(angle) * (radius + rimThickness / 2);
        ctx.beginPath();
        ctx.arc(px, py, Math.max(2.6, rimThickness * 0.22), 0, TAU);
        ctx.fillStyle = pegColor;
        ctx.fill();
      }

      ctx.restore();
    },
    [canvasSize, theme, wedges]
  );

  // ResizeObserver for crisp HiDPI sizing
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const side = Math.floor(Math.min(rect.width, rect.height));
      if (side > 100) setCanvasSize(side);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    drawWheel(rotationRef.current);
    const idx = findWedgeAtPointer(rotationRef.current);
    if (idx >= 0 && wedges[idx]) {
      setPointerName(wedges[idx].participant.name);
    } else {
      setPointerName('');
    }
  }, [drawWheel, findWedgeAtPointer, wedges]);

  const startSpin = useCallback(() => {
    if (isSpinning || modalOpen) return;
    if (activeParticipants.length === 0) {
      notify('Danh sách đang trống. Hãy thêm hoặc khôi phục người tham gia.');
      return;
    }

    const chosen = pickWeightedOne(activeParticipants);
    if (!chosen) return;
    const winIdx = wedges.findIndex((w) => w.participant.id === chosen.id);
    if (winIdx < 0) return;

    const targetWedge = wedges[winIdx];
    // Safe margin inside the winning wedge (15% .. 85%)
    const targetLocal = targetWedge.start + (0.15 + 0.7 * cryptoRandomFloat()) * targetWedge.span;
    const desiredMod = (((POINTER_ANGLE - targetLocal) % TAU) + TAU) % TAU;
    const startRot = rotationRef.current;
    const currentMod = ((startRot % TAU) + TAU) % TAU;
    let deltaMod = desiredMod - currentMod;
    if (deltaMod <= 0) deltaMod += TAU;

    const extraTurns = 6 + Math.floor(spinDurationSec / 2);
    const endRot = startRot + extraTurns * TAU + deltaMod;
    const durationMs = spinDurationSec * 1000;
    const startTime = performance.now();

    setIsSpinning(true);
    lastWedgeRef.current = findWedgeAtPointer(startRot);

    const frame = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      // Quintic ease-out for thrilling slow-down
      const eased = 1 - Math.pow(1 - t, 5);
      const rot = startRot + (endRot - startRot) * eased;
      rotationRef.current = rot;
      drawWheel(rot);

      const curIdx = findWedgeAtPointer(rot);
      if (curIdx !== lastWedgeRef.current && curIdx >= 0) {
        lastWedgeRef.current = curIdx;
        setPointerName(wedges[curIdx]?.participant.name ?? '');
        const pitch = 0.9 + (1 - t) * 0.35;
        playTick(pitch);
        setPointerKick(true);
        if (kickTimerRef.current) window.clearTimeout(kickTimerRef.current);
        kickTimerRef.current = window.setTimeout(() => setPointerKick(false), 65);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
        setIsSpinning(false);
        setPointerName(targetWedge.participant.name);
        onWinnerPicked({
          mode: 'wheel',
          prizeId: selectedPrize?.id,
          prizeName: selectedPrize
            ? `${selectedPrize.tier ? `${selectedPrize.tier} — ` : ''}${selectedPrize.name}`
            : 'Vòng quay may mắn',
          winners: [targetWedge.participant],
        });
      }
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [
    activeParticipants,
    drawWheel,
    findWedgeAtPointer,
    isSpinning,
    modalOpen,
    notify,
    onWinnerPicked,
    selectedPrize,
    spinDurationSec,
    wedges,
  ]);

  // Trigger from global Space key
  useEffect(() => {
    if (triggerCount !== lastTriggerRef.current) {
      lastTriggerRef.current = triggerCount;
      startSpin();
    }
  }, [triggerCount, startSpin]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (kickTimerRef.current !== null) window.clearTimeout(kickTimerRef.current);
    };
  }, []);

  if (activeParticipants.length === 0) {
    return (
      <div className="empty-state">
        <h3>Chưa có ai trong danh sách quay</h3>
        <p>Mở bảng bên phải → <strong>Danh sách</strong> để thêm người hoặc bấm <strong>Khôi phục tất cả</strong>.</p>
      </div>
    );
  }

  return (
    <div className="mode-container">
      <div className="mode-toolbar">
        <div className="mode-toolbar-group">
          <div className="segmented" role="group" aria-label="Thời gian quay">
            {[
              { sec: 4, label: 'Nhanh (4s)' },
              { sec: 6, label: 'Vừa (6s)' },
              { sec: 9, label: 'Hồi hộp (9s)' },
            ].map((opt) => (
              <button
                key={opt.sec}
                type="button"
                className={spinDurationSec === opt.sec ? 'active' : ''}
                disabled={isSpinning}
                onClick={() => onSpinDurationChange(opt.sec)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {activeParticipants.length > 40 && (
          <div className="mode-hint-bar">
            <AlertCircle size={14} /> Danh sách đông ({activeParticipants.length} người) — nên dùng tab{' '}
            <strong>Quay số YEP</strong> để chiếu LED rõ nhất
          </div>
        )}
      </div>

      <div className="wheel-stage">
        <div ref={wrapRef} className="wheel-wrap">
          <svg
            className={`wheel-pointer ${pointerKick ? 'kick' : ''}`}
            viewBox="0 0 42 48"
            aria-hidden="true"
          >
            <path
              d="M21 46 L4 10 C2 4 7 2 21 2 C35 2 40 4 38 10 Z"
              fill="var(--wheel-pointer)"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            <circle cx="21" cy="12" r="4.5" fill="#FFFFFF" />
          </svg>
          <canvas ref={canvasRef} className="wheel-canvas" />
          <button
            id="btn-wheel-spin"
            type="button"
            className="wheel-center-btn"
            disabled={isSpinning}
            onClick={startSpin}
          >
            {isSpinning ? '...' : 'QUAY'}
          </button>
        </div>

        <div className="wheel-side-cta">
          <div className="wheel-live-readout">
            {isSpinning ? 'Kim đang chỉ vào...' : 'Đang dừng ở vị trí'}
            <strong>{pointerName || '—'}</strong>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            style={{ width: '100%' }}
            disabled={isSpinning}
            onClick={startSpin}
          >
            <Play size={18} />
            {isSpinning ? 'Đang quay...' : 'Quay ngay'}
          </button>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            Nhấn <span className="kbd-hint">Space</span> để quay · Trọng số được tính chuẩn xác theo tỷ lệ ô.
          </div>
        </div>
      </div>
    </div>
  );
};
