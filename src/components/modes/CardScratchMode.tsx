import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Shuffle, Sparkles, RefreshCw } from 'lucide-react';
import type { Participant, PendingWinnerReveal, Prize } from '../../types';
import { cryptoShuffle, pickWeightedOne } from '../../utils/random';
import { playFlip, playScratch, playFanfare } from '../../utils/sound';

interface CardScratchModeProps {
  activeParticipants: Participant[];
  selectedPrize: Prize | null;
  onWinnerPicked: (reveal: PendingWinnerReveal) => void;
  onCelebrate: (grand: boolean) => void;
  notify: (msg: string) => void;
}

type SubMode = 'flip' | 'scratch';

interface FlipCardItem {
  id: string;
  slot: number;
  participant: Participant;
  flipped: boolean;
}

export const CardScratchMode: React.FC<CardScratchModeProps> = ({
  activeParticipants,
  selectedPrize,
  onWinnerPicked,
  onCelebrate,
  notify,
}) => {
  const [subMode, setSubMode] = useState<SubMode>('flip');
  const [cardCount, setCardCount] = useState(10);
  const [cards, setCards] = useState<FlipCardItem[]>([]);
  const [shuffling, setShuffling] = useState(false);

  // Scratch card state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const scratchTargetRef = useRef<Participant | null>(null);

  const [scratchWinner, setScratchWinner] = useState<Participant | null>(null);
  const [scratchPct, setScratchPct] = useState(0);
  const [scratchRevealed, setScratchRevealed] = useState(false);

  const dealCards = useCallback(() => {
    const shuffled = cryptoShuffle(activeParticipants);
    const n = Math.min(cardCount, shuffled.length);
    setShuffling(true);
    setCards(
      shuffled.slice(0, n).map((p, idx) => ({
        id: `c-${p.id}-${idx}-${Date.now()}`,
        slot: idx + 1,
        participant: p,
        flipped: false,
      }))
    );
    window.setTimeout(() => setShuffling(false), 450);
  }, [activeParticipants, cardCount]);

  useEffect(() => {
    dealCards();
  }, [cardCount]);

  const handleFlip = (card: FlipCardItem) => {
    if (card.flipped) return;
    playFlip();
    setCards((prev) => prev.map((c) => (c.id === card.id ? { ...c, flipped: true } : c)));
    onWinnerPicked({
      mode: 'cards',
      prizeId: selectedPrize?.id,
      prizeName: selectedPrize
        ? `${selectedPrize.tier ? `${selectedPrize.tier} — ` : ''}${selectedPrize.name}`
        : 'Lật thẻ may mắn',
      winners: [card.participant],
      subtitle: `Đã lật lá bài số ${card.slot}`,
    });
  };

  // Paint realistic brushed metallic gold/silver foil onto the scratch canvas
  const paintFoil = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.floor(rect.width || 520));
    const h = Math.max(160, Math.floor(rect.height || 270));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#B9BCC2');
    grad.addColorStop(0.28, '#E4E6EB');
    grad.addColorStop(0.5, '#A9ADB5');
    grad.addColorStop(0.75, '#DADCE2');
    grad.addColorStop(1, '#8D929C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Brushed metallic lines
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    for (let y = 0; y < h; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + ((y % 6) - 3));
      ctx.stroke();
    }

    // Center watermark
    ctx.fillStyle = 'rgba(22, 30, 46, 0.58)';
    ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CÀO ĐỂ XEM KẾT QUẢ', w / 2, h / 2 - 10);
    ctx.font = '600 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(22, 30, 46, 0.48)';
    ctx.fillText('Giữ chuột hoặc dùng ngón tay chà lên lớp bạc', w / 2, h / 2 + 20);
  }, []);

  const prepareNewScratch = useCallback(() => {
    const picked = pickWeightedOne(activeParticipants);
    scratchTargetRef.current = picked;
    setScratchWinner(picked);
    setScratchPct(0);
    setScratchRevealed(false);
    window.requestAnimationFrame(() => paintFoil());
  }, [activeParticipants, paintFoil]);

  useEffect(() => {
    if (subMode === 'scratch') {
      prepareNewScratch();
    }
  }, [subMode]);

  const measureScratched = () => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    let total = 0;
    // Sample every 16th pixel for crisp speed
    for (let i = 3; i < data.length; i += 64) {
      total++;
      if (data[i] < 128) cleared++;
    }
    return total === 0 ? 0 : Math.round((cleared / total) * 100);
  };

  const revealFullScratch = useCallback(() => {
    if (!scratchWinner || scratchRevealed) return;
    setScratchRevealed(true);
    setScratchPct(100);
    playFanfare(false);
    onCelebrate(false);
    onWinnerPicked({
      mode: 'cards',
      prizeId: selectedPrize?.id,
      prizeName: selectedPrize
        ? `${selectedPrize.tier ? `${selectedPrize.tier} — ` : ''}${selectedPrize.name}`
        : 'Cào thẻ may mắn',
      winners: [scratchWinner],
      subtitle: 'Đã mở lớp phủ bạc!',
    });
  }, [onCelebrate, onWinnerPicked, scratchRevealed, scratchWinner, selectedPrize]);

  const scratchAt = (clientX: number, clientY: number) => {
    if (scratchRevealed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 42;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (lastPosRef.current) {
      ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
      ctx.lineTo(x, y);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.1, y + 0.1);
    }
    ctx.stroke();
    lastPosRef.current = { x, y };
    playScratch();

    const pct = measureScratched();
    setScratchPct(pct);
    if (pct >= 55) {
      revealFullScratch();
    }
  };

  if (activeParticipants.length === 0) {
    return (
      <div className="empty-state">
        <h3>Chưa có người tham gia</h3>
        <p>Thêm danh sách hoặc bấm <strong>Khôi phục tất cả</strong> trong bảng bên phải.</p>
      </div>
    );
  }

  return (
    <div className="mode-container">
      <div className="mode-toolbar">
        <div className="segmented" role="group" aria-label="Chọn kiểu thẻ">
          <button
            id="card-sub-flip"
            type="button"
            className={subMode === 'flip' ? 'active' : ''}
            onClick={() => setSubMode('flip')}
          >
            🃏 Lật thẻ bài (3D)
          </button>
          <button
            id="card-sub-scratch"
            type="button"
            className={subMode === 'scratch' ? 'active' : ''}
            onClick={() => setSubMode('scratch')}
          >
            🪙 Cào thẻ may mắn
          </button>
        </div>

        {subMode === 'flip' ? (
          <div className="mode-toolbar-group">
            <select
              className="prize-select"
              style={{ height: 32, fontSize: 12 }}
              value={cardCount}
              onChange={(e) => setCardCount(Number(e.target.value))}
            >
              {[6, 8, 10, 12, 15].map((n) => (
                <option key={n} value={n}>
                  {n} lá bài
                </option>
              ))}
            </select>
            <button
              id="btn-cards-shuffle"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                dealCards();
                notify('Đã xáo bài mới!');
              }}
            >
              <Shuffle size={14} /> Xáo bài
            </button>
          </div>
        ) : (
          <div className="mode-toolbar-group">
            <button
              id="btn-scratch-next"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={prepareNewScratch}
            >
              <RefreshCw size={14} /> Rút thẻ tiếp theo
            </button>
          </div>
        )}
      </div>

      {subMode === 'flip' ? (
        <div className={`cards-grid ${shuffling ? 'shuffling' : ''}`}>
          {cards.map((card) => (
            <button
              key={card.id}
              id={`flip-card-${card.slot}`}
              type="button"
              className={`flip-card ${card.flipped ? 'flipped' : ''}`}
              onClick={() => handleFlip(card)}
            >
              <div className="flip-card-inner">
                <div className="flip-face flip-back">
                  <div className="flip-back-pattern">
                    <Sparkles size={22} />
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 14 }}>
                      #{card.slot}
                    </span>
                  </div>
                </div>
                <div className="flip-face flip-front">
                  <div className="mystery-back-label">{card.participant.name}</div>
                  <div className="mystery-back-sub">
                    {card.participant.code}
                    {card.participant.department ? ` · ${card.participant.department}` : ''}
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="scratch-stage">
          <div className="scratch-card-frame">
            <div className="scratch-underlay">
              <div className="scratch-prize-label">
                {selectedPrize
                  ? `${selectedPrize.tier ? `${selectedPrize.tier} — ` : ''}${selectedPrize.name}`
                  : 'Người may mắn'}
              </div>
              <div className="scratch-winner-name">{scratchWinner?.name || '—'}</div>
              <div className="scratch-winner-meta">
                {scratchWinner?.code}
                {scratchWinner?.department ? ` · ${scratchWinner.department}` : ''}
              </div>
            </div>
            <canvas
              ref={canvasRef}
              className={`scratch-canvas ${scratchRevealed ? 'revealed' : ''}`}
              onPointerDown={(e) => {
                drawingRef.current = true;
                lastPosRef.current = null;
                e.currentTarget.setPointerCapture(e.pointerId);
                scratchAt(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!drawingRef.current) return;
                scratchAt(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                drawingRef.current = false;
                lastPosRef.current = null;
              }}
              onPointerCancel={() => {
                drawingRef.current = false;
                lastPosRef.current = null;
              }}
            />
          </div>

          <div className="scratch-progress">
            <span>Đã cào {scratchPct}%</span>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${scratchPct}%` }} />
            </div>
            <button
              id="btn-scratch-instant"
              type="button"
              className="btn btn-primary btn-sm"
              disabled={scratchRevealed || !scratchWinner}
              onClick={revealFullScratch}
            >
              Cào nhanh
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
