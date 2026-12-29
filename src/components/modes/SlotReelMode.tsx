import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Check, RefreshCw } from 'lucide-react';
import type { Participant, Prize } from '../../types';
import { cryptoRandomInt, pickWeightedBatch, pickWeightedOne } from '../../utils/random';
import { playSlotStop, playFanfare } from '../../utils/sound';

interface SlotReelModeProps {
  activeParticipants: Participant[];
  selectedPrize: Prize | null;
  onConfirmWinners: (winners: Participant[], prize: Prize | null) => void;
  onCelebrate: (grand: boolean) => void;
  triggerCount: number;
  modalOpen: boolean;
  notify: (msg: string) => void;
}

const CHAR_POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export const SlotReelMode: React.FC<SlotReelModeProps> = ({
  activeParticipants,
  selectedPrize,
  onConfirmWinners,
  onCelebrate,
  triggerCount,
  modalOpen,
  notify,
}) => {
  const [batchSize, setBatchSize] = useState<number>(selectedPrize?.batchSize ?? 1);
  const [isSpinning, setIsSpinning] = useState(false);
  const [revealed, setRevealed] = useState<Participant[]>([]);
  const [lockedSlots, setLockedSlots] = useState<boolean[]>([]);
  const [displayReels, setDisplayReels] = useState<string[]>(['?', '?', '?', '?', '?']);
  const [displayNames, setDisplayNames] = useState<Array<{ name: string; code: string; dept: string }>>([]);
  const [awaitingConfirm, setAwaitingConfirm] = useState(false);

  const timersRef = useRef<number[]>([]);
  const intervalsRef = useRef<number[]>([]);
  const lastTriggerRef = useRef(triggerCount);
  const prevPrizeIdRef = useRef(selectedPrize?.id);

  // Sync batch size when user switches active prize
  useEffect(() => {
    if (selectedPrize?.id !== prevPrizeIdRef.current) {
      prevPrizeIdRef.current = selectedPrize?.id;
      if (!isSpinning && !awaitingConfirm && selectedPrize) {
        setBatchSize(Math.min(10, Math.max(1, selectedPrize.batchSize || 1)));
      }
    }
  }, [selectedPrize, isSpinning, awaitingConfirm]);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    intervalsRef.current.forEach((i) => window.clearInterval(i));
    timersRef.current = [];
    intervalsRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const startDraw = useCallback(() => {
    if (isSpinning || modalOpen) return;
    if (activeParticipants.length === 0) {
      notify('Không còn người tham gia để quay.');
      return;
    }

    clearTimers();
    const actualCount = Math.min(batchSize, activeParticipants.length);
    const winners = pickWeightedBatch(activeParticipants, actualCount);
    setRevealed(winners);
    setAwaitingConfirm(false);
    setIsSpinning(true);

    if (actualCount === 1) {
      const target = winners[0];
      const paddedCode = (target.code || 'WIN01').toUpperCase().padEnd(5, ' ').slice(0, 8);
      const cols = Math.max(5, paddedCode.trim().length);
      const targetChars = paddedCode.slice(0, cols).split('');

      setDisplayReels(targetChars.map(() => '0'));
      setLockedSlots(targetChars.map(() => false));
      setDisplayNames([{ name: 'Đang quay...', code: '', dept: 'Hồi hộp chờ kết quả' }]);

      const lockedFlags = targetChars.map(() => false);
      const iv = window.setInterval(() => {
        setDisplayReels(
          targetChars.map((ch, idx) =>
            lockedFlags[idx] ? ch : CHAR_POOL[cryptoRandomInt(CHAR_POOL.length)]
          )
        );
        const rnd = activeParticipants[cryptoRandomInt(activeParticipants.length)];
        setDisplayNames([{ name: rnd.name, code: rnd.code, dept: rnd.department }]);
      }, 55);
      intervalsRef.current.push(iv);

      targetChars.forEach((ch, idx) => {
        const t = window.setTimeout(() => {
          lockedFlags[idx] = true;
          setLockedSlots([...lockedFlags]);
          setDisplayReels((prev) => {
            const copy = [...prev];
            copy[idx] = ch;
            return copy;
          });
          playSlotStop(idx);

          if (idx === targetChars.length - 1) {
            clearTimers();
            setDisplayNames([{ name: target.name, code: target.code, dept: target.department }]);
            setIsSpinning(false);
            setAwaitingConfirm(true);
            const isGrand = (selectedPrize?.tier || '').toLowerCase().includes('đặc biệt');
            playFanfare(isGrand);
            onCelebrate(isGrand);
          }
        }, 750 + idx * 320);
        timersRef.current.push(t);
      });
    } else {
      const lockedFlags = winners.map(() => false);
      setLockedSlots(lockedFlags);
      setDisplayNames(
        winners.map(() => {
          const rnd = activeParticipants[cryptoRandomInt(activeParticipants.length)];
          return { name: rnd.name, code: rnd.code, dept: rnd.department };
        })
      );

      const iv = window.setInterval(() => {
        setDisplayNames(
          winners.map((w, idx) => {
            if (lockedFlags[idx]) return { name: w.name, code: w.code, dept: w.department };
            const rnd = activeParticipants[cryptoRandomInt(activeParticipants.length)];
            return { name: rnd.name, code: rnd.code, dept: rnd.department };
          })
        );
      }, 65);
      intervalsRef.current.push(iv);

      winners.forEach((w, idx) => {
        const t = window.setTimeout(() => {
          lockedFlags[idx] = true;
          setLockedSlots([...lockedFlags]);
          setDisplayNames((prev) => {
            const copy = [...prev];
            copy[idx] = { name: w.name, code: w.code, dept: w.department };
            return copy;
          });
          playSlotStop(idx % 6);

          if (idx === winners.length - 1) {
            clearTimers();
            setIsSpinning(false);
            setAwaitingConfirm(true);
            playFanfare(false);
            onCelebrate(false);
          }
        }, 650 + idx * 290);
        timersRef.current.push(t);
      });
    }
  }, [activeParticipants, batchSize, isSpinning, modalOpen, notify, onCelebrate, selectedPrize]);

  const handleRedrawOne = (slotIndex: number) => {
    const currentIds = new Set(revealed.map((r) => r.id));
    const pool = activeParticipants.filter((p) => !currentIds.has(p.id));
    if (pool.length === 0) {
      notify('Không còn người khác để bốc bù!');
      return;
    }
    const replacement = pickWeightedOne(pool);
    if (!replacement) return;

    const next = [...revealed];
    next[slotIndex] = replacement;
    setRevealed(next);
    setDisplayNames((prev) => {
      const copy = [...prev];
      copy[slotIndex] = {
        name: replacement.name,
        code: replacement.code,
        dept: replacement.department,
      };
      return copy;
    });
    if (revealed.length === 1) {
      const padded = (replacement.code || 'WIN01').toUpperCase().slice(0, 8);
      setDisplayReels(padded.split(''));
    }
    playSlotStop(slotIndex % 6);
    notify(`Đã bốc bù: ${replacement.name}`);
  };

  const handleConfirmAll = () => {
    if (revealed.length === 0) return;
    onConfirmWinners(revealed, selectedPrize);
    setAwaitingConfirm(false);
    setRevealed([]);
    setDisplayNames([]);
    setLockedSlots([]);
    setDisplayReels(['?', '?', '?', '?', '?']);
  };

  useEffect(() => {
    if (triggerCount !== lastTriggerRef.current) {
      lastTriggerRef.current = triggerCount;
      if (awaitingConfirm) {
        handleConfirmAll();
      } else {
        startDraw();
      }
    }
  });

  if (activeParticipants.length === 0) {
    return (
      <div className="empty-state">
        <h3>Không còn người tham gia</h3>
        <p>Vui lòng thêm danh sách hoặc bấm <strong>Khôi phục tất cả</strong> trong bảng bên phải.</p>
      </div>
    );
  }

  const showBatchGrid = batchSize > 1 || revealed.length > 1;

  return (
    <div className="mode-container">
      <div className="mode-toolbar">
        <div className="mode-toolbar-group">
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>
            Quay mỗi lượt:
          </span>
          <div className="segmented" role="group" aria-label="Số người quay mỗi lượt">
            {[1, 2, 3, 5, 10].map((n) => (
              <button
                key={n}
                id={`slot-batch-${n}`}
                type="button"
                className={batchSize === n ? 'active' : ''}
                disabled={isSpinning || awaitingConfirm}
                onClick={() => {
                  setBatchSize(n);
                  setRevealed([]);
                  setDisplayNames([]);
                  setLockedSlots([]);
                }}
              >
                {n} người
              </button>
            ))}
          </div>
        </div>
        <div style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 600 }}>
          Tối ưu cho màn LED hội trường &amp; danh sách đông 100–1000+ người
        </div>
      </div>

      <div className="slot-stage">
        {!showBatchGrid ? (
          <div className="slot-single-cabinet">
            <div className="slot-code-reels" aria-label="Cột mã nhân viên">
              {displayReels.map((ch, idx) => (
                <div
                  key={idx}
                  className={`slot-reel-cell ${
                    isSpinning && !lockedSlots[idx] ? 'spinning' : ''
                  } ${lockedSlots[idx] ? 'locked' : ''}`}
                >
                  {ch}
                </div>
              ))}
            </div>
            <div className="slot-name-banner">
              <div className="slot-name-main">
                {displayNames[0]?.name || 'Sẵn sàng quay số'}
              </div>
              <div className="slot-dept-sub">
                {displayNames[0]?.dept ||
                  (selectedPrize ? `Giải: ${selectedPrize.name}` : 'Nhấn QUAY SỐ để bắt đầu')}
              </div>
            </div>
          </div>
        ) : (
          <div className="slot-batch-grid">
            {Array.from({ length: Math.min(batchSize, Math.max(revealed.length, Math.min(batchSize, activeParticipants.length))) }).map(
              (_, idx) => {
                const item = displayNames[idx];
                const locked = lockedSlots[idx];
                return (
                  <div key={idx} className={`slot-batch-card ${locked ? 'locked' : ''}`}>
                    <div className="slot-batch-index">SUẤT #{idx + 1}</div>
                    <div className="slot-batch-name">{item?.name || '— — —'}</div>
                    <div className="slot-batch-meta">
                      {item ? `${item.code}${item.dept ? ` · ${item.dept}` : ''}` : 'Chờ quay'}
                    </div>
                    {awaitingConfirm && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: 4 }}
                        onClick={() => handleRedrawOne(idx)}
                      >
                        <RefreshCw size={12} /> Vắng mặt → Bốc bù
                      </button>
                    )}
                  </div>
                );
              }
            )}
          </div>
        )}

        <div className="slot-result-actions">
          {!awaitingConfirm ? (
            <button
              id="btn-slot-draw"
              type="button"
              className="btn btn-primary btn-lg"
              disabled={isSpinning}
              onClick={startDraw}
            >
              <Play size={18} />
              {isSpinning ? 'Đang quay số...' : `Quay ${Math.min(batchSize, activeParticipants.length)} người`}
            </button>
          ) : (
            <>
              {revealed.length === 1 && (
                <button
                  id="btn-slot-redraw-single"
                  type="button"
                  className="btn btn-secondary btn-lg"
                  onClick={() => handleRedrawOne(0)}
                >
                  <RefreshCw size={17} /> Vắng mặt → Bốc bù
                </button>
              )}
              <button
                id="btn-slot-confirm-all"
                type="button"
                className="btn btn-primary btn-lg"
                onClick={handleConfirmAll}
              >
                <Check size={18} /> Xác nhận tất cả ({revealed.length})
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
