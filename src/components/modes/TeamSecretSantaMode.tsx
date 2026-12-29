import React, { useState } from 'react';
import { Shuffle, Copy, Download, Eye, EyeOff, Lock } from 'lucide-react';
import type { Participant, SecretSantaPair, TeamResult } from '../../types';
import { generateSecretSanta, splitIntoTeams } from '../../utils/random';
import { exportSecretSantaExcel, exportTeamsExcel } from '../../utils/excel';

type TeamTab = 'teams' | 'santa';

interface TeamSecretSantaModeProps {
  participants: Participant[];
  notify: (msg: string) => void;
}

export const TeamSecretSantaMode: React.FC<TeamSecretSantaModeProps> = ({
  participants,
  notify,
}) => {
  const [subTab, setSubTab] = useState<TeamTab>('teams');
  const [teamCount, setTeamCount] = useState(4);
  const [balanceByDept, setBalanceByDept] = useState(true);
  const [teams, setTeams] = useState<TeamResult[]>([]);

  // Secret Santa state
  const [avoidSameDept, setAvoidSameDept] = useState(true);
  const [santaPairs, setSantaPairs] = useState<SecretSantaPair[]>([]);
  const [revealedIndex, setRevealedIndex] = useState<number | null>(null);
  const [showAllSanta, setShowAllSanta] = useState(false);

  const usable = participants.filter((p) => p.active);
  const sourceList = usable.length >= 2 ? usable : participants;

  const handleSplitTeams = () => {
    if (sourceList.length < 2) {
      notify('Cần ít nhất 2 người để chia đội.');
      return;
    }
    const existingNames = teams.map((t) => t.name);
    const created = splitIntoTeams(sourceList, teamCount, balanceByDept, existingNames);
    setTeams(created);
    notify(`Đã chia ${sourceList.length} người thành ${created.length} đội!`);
  };

  const handleCopyTeams = async () => {
    if (teams.length === 0) return;
    const text = teams
      .map(
        (t) =>
          `🏆 ${t.name} (${t.members.length} người):\n` +
          t.members.map((m) => `  - ${m.name} (${m.department})`).join('\n')
      )
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      notify('Đã sao chép danh sách chia đội');
    } catch {
      notify('Không thể truy cập clipboard');
    }
  };

  const handleGenerateSanta = () => {
    if (sourceList.length < 2) {
      notify('Cần ít nhất 2 người để ghép Secret Santa.');
      return;
    }
    const { pairs, avoidedSameDept } = generateSecretSanta(sourceList, avoidSameDept);
    setSantaPairs(pairs);
    setRevealedIndex(null);
    setShowAllSanta(false);
    if (avoidSameDept && !avoidedSameDept) {
      notify('Đã ghép xong (không trùng chính mình; một số phòng đông không thể tách 100%).');
    } else {
      notify(`Đã ghép bí mật ${pairs.length} cặp Secret Santa — đảm bảo không ai bốc trúng chính mình!`);
    }
  };

  const handleToggleSantaCard = (idx: number) => {
    if (showAllSanta) return;
    if (revealedIndex === idx) {
      // Hide again and mark viewed
      setRevealedIndex(null);
      setSantaPairs((prev) => prev.map((p, i) => (i === idx ? { ...p, viewed: true } : p)));
    } else {
      setRevealedIndex(idx);
    }
  };

  return (
    <div className="mode-container">
      <div className="mode-toolbar">
        <div className="segmented" role="group" aria-label="Chọn tính năng nhóm">
          <button
            id="teams-sub-split"
            type="button"
            className={subTab === 'teams' ? 'active' : ''}
            onClick={() => setSubTab('teams')}
          >
            👥 Chia đội ngẫu nhiên
          </button>
          <button
            id="teams-sub-santa"
            type="button"
            className={subTab === 'santa' ? 'active' : ''}
            onClick={() => setSubTab('santa')}
          >
            🎅 Secret Santa (Đổi quà bí mật)
          </button>
        </div>

        {subTab === 'teams' ? (
          <div className="mode-toolbar-group">
            <label className="toggle-chip">
              Số đội:
              <select
                className="prize-select"
                style={{ height: 30, fontSize: 12 }}
                value={teamCount}
                onChange={(e) => setTeamCount(Number(e.target.value))}
              >
                {[2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>
                    {n} đội
                  </option>
                ))}
              </select>
            </label>
            <label className="toggle-chip">
              <input
                type="checkbox"
                checked={balanceByDept}
                onChange={(e) => setBalanceByDept(e.target.checked)}
              />
              Cân bằng phòng ban
            </label>
            <button
              id="btn-split-teams"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleSplitTeams}
            >
              <Shuffle size={14} /> {teams.length > 0 ? 'Xáo lại' : 'Chia đội ngay'}
            </button>
            {teams.length > 0 && (
              <>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyTeams}>
                  <Copy size={13} /> Copy
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => exportTeamsExcel(teams)}
                >
                  <Download size={13} /> Excel
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="mode-toolbar-group">
            <label className="toggle-chip">
              <input
                type="checkbox"
                checked={avoidSameDept}
                onChange={(e) => setAvoidSameDept(e.target.checked)}
              />
              Tránh cùng phòng ban
            </label>
            <button
              id="btn-santa-generate"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleGenerateSanta}
            >
              <Shuffle size={14} /> {santaPairs.length > 0 ? 'Ghép lại' : 'Ghép cặp ngay'}
            </button>
            {santaPairs.length > 0 && (
              <>
                <button
                  id="btn-santa-toggle-all"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setShowAllSanta((v) => !v);
                    setRevealedIndex(null);
                  }}
                >
                  {showAllSanta ? <EyeOff size={13} /> : <Eye size={13} />}
                  {showAllSanta ? 'Ẩn tất cả' : 'BTC: Hiện tất cả'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => exportSecretSantaExcel(santaPairs)}
                >
                  <Download size={13} /> Excel mật
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {subTab === 'teams' ? (
        teams.length === 0 ? (
          <div className="empty-state">
            <h3>Chia đội Teambuilding &amp; Workshop siêu nhanh</h3>
            <p>
              Đang sẵn sàng <strong>{sourceList.length}</strong> người. Bấm <strong>Chia đội ngay</strong> để phân bổ đều (có thể cân bằng theo phòng ban).
            </p>
            <button type="button" className="btn btn-primary btn-lg" onClick={handleSplitTeams}>
              <Shuffle size={18} /> Chia thành {teamCount} đội
            </button>
          </div>
        ) : (
          <div className="teams-grid">
            {teams.map((team, tIdx) => (
              <div key={team.id} className="team-card">
                <div className="team-card-header">
                  <input
                    className="team-name-input"
                    value={team.name}
                    aria-label={`Tên đội ${tIdx + 1}`}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTeams((prev) =>
                        prev.map((it) => (it.id === team.id ? { ...it, name: val } : it))
                      );
                    }}
                  />
                  <span className="stat-chip muted" style={{ flexShrink: 0 }}>
                    {team.members.length}
                  </span>
                </div>
                <div className="team-members">
                  {team.members.map((m) => (
                    <div key={m.id} className="team-member-row">
                      <span style={{ fontWeight: 700 }}>{m.name}</span>
                      <span className="team-member-dept">{m.department}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      ) : santaPairs.length === 0 ? (
        <div className="empty-state">
          <h3>Bốc thăm đổi quà bí mật (Secret Santa)</h3>
          <p>
            Thuật toán hoán vị mật mã đảm bảo <strong>100% không ai bốc trúng chính mình</strong>. Mỗi người bấm tên mình để xem bí mật rồi đóng lại chuyển máy.
          </p>
          <button type="button" className="btn btn-primary btn-lg" onClick={handleGenerateSanta}>
            <Shuffle size={18} /> Ghép cặp cho {sourceList.length} người
          </button>
        </div>
      ) : (
        <div className="santa-grid">
          {santaPairs.map((pair, idx) => {
            const isOpen = showAllSanta || revealedIndex === idx;
            return (
              <div key={pair.giver.id} className={`santa-card ${pair.viewed ? 'viewed' : ''}`}>
                <div>
                  <div className="santa-giver-name">{pair.giver.name}</div>
                  <div className="santa-giver-meta">
                    {pair.giver.code} · {pair.giver.department}
                  </div>
                </div>

                {isOpen ? (
                  <div className="santa-reveal-box">
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 700 }}>
                      BẠN SẼ TẶNG QUÀ CHO:
                    </div>
                    <strong>{pair.receiver.name}</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {pair.receiver.code} · {pair.receiver.department}
                    </div>
                    {!showAllSanta && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ marginTop: 10, width: '100%' }}
                        onClick={() => handleToggleSantaCard(idx)}
                      >
                        Đã nhớ → Ẩn lại
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    className={`btn btn-sm ${pair.viewed ? 'btn-secondary' : 'btn-primary'}`}
                    onClick={() => handleToggleSantaCard(idx)}
                  >
                    <Lock size={13} />
                    {pair.viewed ? 'Đã xem (Mở lại)' : 'Tôi là người này → Xem'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
