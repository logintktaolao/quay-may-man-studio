import React from 'react';
import { Gift, Users } from 'lucide-react';
import type { Prize } from '../types';

interface PrizeBarProps {
  prizes: Prize[];
  selectedPrizeId: string | null;
  onSelectPrize: (id: string) => void;
  activeCount: number;
  totalCount: number;
  autoRemoveWinner: boolean;
  onToggleAutoRemove: (val: boolean) => void;
}

export const PrizeBar: React.FC<PrizeBarProps> = ({
  prizes,
  selectedPrizeId,
  onSelectPrize,
  activeCount,
  totalCount,
  autoRemoveWinner,
  onToggleAutoRemove,
}) => {
  const selected = prizes.find((p) => p.id === selectedPrizeId) ?? prizes[0] ?? null;

  return (
    <div className="prize-bar">
      <div className="prize-bar-left">
        <span className="prize-label">
          <Gift size={14} /> Giải đang quay
        </span>
        {prizes.length > 0 ? (
          <>
            <select
              id="select-active-prize"
              className="prize-select"
              value={selected?.id ?? ''}
              onChange={(e) => onSelectPrize(e.target.value)}
            >
              {prizes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.tier ? `${p.tier} — ` : ''}
                  {p.name} ({p.remainingQuantity}/{p.totalQuantity})
                </option>
              ))}
            </select>
            {selected && (
              <span
                className={`stat-chip ${selected.remainingQuantity === 0 ? 'warn' : ''}`}
              >
                {selected.remainingQuantity > 0
                  ? `Còn ${selected.remainingQuantity}/${selected.totalQuantity} giải`
                  : 'Đã trao hết giải này'}
              </span>
            )}
          </>
        ) : (
          <span className="stat-chip muted">Chưa thiết lập giải (bốc thăm tự do)</span>
        )}
      </div>

      <div className="prize-bar-right">
        <span className="stat-chip muted">
          <Users size={13} /> {activeCount}/{totalCount} người còn lại
        </span>
        <label className="toggle-chip" title="Tự động ẩn người đã trúng khỏi các lượt quay tiếp theo">
          <input
            id="chk-auto-remove-winner"
            type="checkbox"
            checked={autoRemoveWinner}
            onChange={(e) => onToggleAutoRemove(e.target.checked)}
          />
          Tự loại người đã trúng
        </label>
      </div>
    </div>
  );
};
