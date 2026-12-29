import React from 'react';
import { Trophy, Check, RotateCcw } from 'lucide-react';
import type { PendingWinnerReveal } from '../types';

interface WinnerModalProps {
  reveal: PendingWinnerReveal;
  onConfirm: () => void;
  onReject: () => void;
}

export const WinnerModal: React.FC<WinnerModalProps> = ({ reveal, onConfirm, onReject }) => {
  const isMulti = reveal.winners.length > 1;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Kết quả trúng giải"
      onClick={(e) => {
        if (e.target === e.currentTarget) onReject();
      }}
    >
      <div className="modal-card">
        <div className="modal-trophy">
          <Trophy size={32} />
        </div>
        <div className="modal-eyebrow">
          {reveal.subtitle || 'Chúc mừng người may mắn!'}
        </div>
        <h2 className="modal-prize">{reveal.prizeName}</h2>

        <div className={`winner-list ${isMulti ? 'multi' : ''}`}>
          {reveal.winners.map((w) => (
            <div key={w.id} className="winner-spotlight">
              <div className="winner-spotlight-name">{w.name}</div>
              {(w.code || w.department) && (
                <div className="winner-spotlight-meta">
                  {w.code && <span>{w.code}</span>}
                  {w.code && w.department && <span>•</span>}
                  {w.department && <span>{w.department}</span>}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="modal-actions">
          <button
            id="btn-winner-reject"
            type="button"
            className="btn btn-secondary btn-lg"
            onClick={onReject}
          >
            <RotateCcw size={17} />
            {reveal.isPrizeDraw ? 'Đóng / Không lưu' : 'Vắng mặt / Quay lại'}
          </button>
          <button
            id="btn-winner-confirm"
            type="button"
            className="btn btn-primary btn-lg"
            onClick={onConfirm}
          >
            <Check size={18} />
            Xác nhận trúng giải
          </button>
        </div>
      </div>
    </div>
  );
};
