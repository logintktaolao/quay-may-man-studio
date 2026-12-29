import React, { useCallback, useEffect, useState } from 'react';
import { Shuffle, Eye } from 'lucide-react';
import type { Participant, PendingWinnerReveal, Prize } from '../../types';
import { cryptoShuffle } from '../../utils/random';
import { playEnvelopeOpen } from '../../utils/sound';

type WallSkin = 'envelope' | 'blindbag' | 'giftbox';
type WallSource = 'participants' | 'prizes';

interface MysteryTile {
  id: string;
  slotNumber: number;
  label: string;
  sub: string;
  opened: boolean;
  participant?: Participant;
  prize?: Prize;
}

interface MysteryWallModeProps {
  activeParticipants: Participant[];
  prizes: Prize[];
  selectedPrize: Prize | null;
  onWinnerPicked: (reveal: PendingWinnerReveal) => void;
  notify: (msg: string) => void;
}

export const MysteryWallMode: React.FC<MysteryWallModeProps> = ({
  activeParticipants,
  prizes,
  selectedPrize,
  onWinnerPicked,
  notify,
}) => {
  const [skin, setSkin] = useState<WallSkin>('envelope');
  const [source, setSource] = useState<WallSource>('participants');
  const [gridCount, setGridCount] = useState<number>(12);
  const [tiles, setTiles] = useState<MysteryTile[]>([]);

  const buildBoard = useCallback(() => {
    if (source === 'participants') {
      const shuffled = cryptoShuffle(activeParticipants);
      const count = gridCount === 0 ? shuffled.length : Math.min(gridCount, shuffled.length);
      const next: MysteryTile[] = shuffled.slice(0, count).map((p, idx) => ({
        id: `m-${p.id}-${idx}-${Date.now()}`,
        slotNumber: idx + 1,
        label: p.name,
        sub: `${p.code}${p.department ? ` · ${p.department}` : ''}`,
        opened: false,
        participant: p,
      }));
      setTiles(next);
    } else {
      const expanded: Prize[] = [];
      for (const pr of prizes) {
        const qty = Math.max(0, pr.remainingQuantity);
        for (let i = 0; i < qty; i++) expanded.push(pr);
      }
      const shuffled = cryptoShuffle(expanded);
      const count = gridCount === 0 ? shuffled.length : Math.min(gridCount, shuffled.length);
      const next: MysteryTile[] = shuffled.slice(0, count).map((pr, idx) => ({
        id: `mp-${pr.id}-${idx}-${Date.now()}`,
        slotNumber: idx + 1,
        label: pr.name,
        sub: pr.tier || 'Phần thưởng',
        opened: false,
        prize: pr,
      }));
      setTiles(next);
    }
  }, [activeParticipants, gridCount, prizes, source]);

  useEffect(() => {
    buildBoard();
  }, [source, gridCount]); // Rebuild when mode/count changes

  const openTile = (tile: MysteryTile) => {
    if (tile.opened) return;
    playEnvelopeOpen();
    setTiles((prev) => prev.map((t) => (t.id === tile.id ? { ...t, opened: true } : t)));

    if (tile.participant) {
      onWinnerPicked({
        mode: 'mystery',
        prizeId: selectedPrize?.id,
        prizeName: selectedPrize
          ? `${selectedPrize.tier ? `${selectedPrize.tier} — ` : ''}${selectedPrize.name}`
          : 'Bốc thăm bí ẩn',
        winners: [tile.participant],
        subtitle: `Đã mở ô số ${tile.slotNumber}`,
      });
    } else if (tile.prize) {
      onWinnerPicked({
        mode: 'mystery',
        prizeId: tile.prize.id,
        prizeName: `${tile.prize.tier ? `${tile.prize.tier} — ` : ''}${tile.prize.name}`,
        winners: [
          {
            id: `prize-slot-${tile.slotNumber}`,
            name: `Ô số ${tile.slotNumber} trúng: ${tile.prize.name}`,
            code: tile.prize.tier || 'QUÀ',
            department: 'Phần thưởng bí ẩn',
            weight: 1,
            active: true,
          },
        ],
        isPrizeDraw: true,
        subtitle: `Mở ${skin === 'envelope' ? 'bao lì xì' : skin === 'blindbag' ? 'túi mù' : 'hộp quà'} #${tile.slotNumber}`,
      });
    }
  };

  const openAll = () => {
    if (tiles.length === 0) return;
    playEnvelopeOpen();
    setTiles((prev) => prev.map((t) => ({ ...t, opened: true })));
    notify(`Đã mở toàn bộ ${tiles.length} ô!`);
  };

  return (
    <div className="mode-container">
      <div className="mode-toolbar">
        <div className="mode-toolbar-group">
          <div className="segmented" role="group" aria-label="Giao diện ô bí ẩn">
            <button
              id="mystery-skin-envelope"
              type="button"
              className={skin === 'envelope' ? 'active' : ''}
              onClick={() => setSkin('envelope')}
            >
              🧧 Bao lì xì
            </button>
            <button
              id="mystery-skin-blindbag"
              type="button"
              className={skin === 'blindbag' ? 'active' : ''}
              onClick={() => setSkin('blindbag')}
            >
              🎁 Túi mù
            </button>
            <button
              id="mystery-skin-giftbox"
              type="button"
              className={skin === 'giftbox' ? 'active' : ''}
              onClick={() => setSkin('giftbox')}
            >
              ✨ Hộp quà
            </button>
          </div>

          <div className="segmented" role="group" aria-label="Nội dung ẩn bên trong">
            <button
              type="button"
              className={source === 'participants' ? 'active' : ''}
              onClick={() => setSource('participants')}
            >
              Bốc người
            </button>
            <button
              type="button"
              className={source === 'prizes' ? 'active' : ''}
              onClick={() => setSource('prizes')}
            >
              Bốc giải
            </button>
          </div>
        </div>

        <div className="mode-toolbar-group">
          <select
            className="prize-select"
            style={{ height: 32, fontSize: 12 }}
            value={gridCount}
            onChange={(e) => setGridCount(Number(e.target.value))}
          >
            {[6, 9, 12, 16, 20, 24].map((n) => (
              <option key={n} value={n}>
                Hiển thị {n} ô
              </option>
            ))}
            <option value={0}>Hiển thị tất cả</option>
          </select>
          <button
            id="btn-mystery-shuffle"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              buildBoard();
              notify('Đã xáo trộn lại toàn bộ ô!');
            }}
          >
            <Shuffle size={14} /> Xáo mới
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={openAll}>
            <Eye size={14} /> Mở tất cả
          </button>
        </div>
      </div>

      {tiles.length === 0 ? (
        <div className="empty-state">
          <h3>Chưa có dữ liệu để bày lên bảng</h3>
          <p>
            {source === 'participants'
              ? 'Hãy thêm hoặc khôi phục người tham gia ở bảng bên phải.'
              : 'Tất cả giải thưởng đã hết số lượng còn lại. Hãy đặt lại số lượng trong tab Giải.'}
          </p>
        </div>
      ) : (
        <div className={`mystery-grid skin-${skin}`}>
          {tiles.map((tile) => (
            <button
              key={tile.id}
              id={`mystery-tile-${tile.slotNumber}`}
              type="button"
              className={`mystery-tile ${tile.opened ? 'opened' : ''}`}
              onClick={() => openTile(tile)}
            >
              <div className="mystery-inner">
                <div className="mystery-front">
                  <div className="seal-badge">
                    {skin === 'envelope' ? 'Lộc' : skin === 'blindbag' ? '?' : '★'}
                  </div>
                  <span className="mystery-num">#{tile.slotNumber}</span>
                </div>
                <div className="mystery-back">
                  <div className="mystery-back-label">{tile.label}</div>
                  <div className="mystery-back-sub">{tile.sub}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
