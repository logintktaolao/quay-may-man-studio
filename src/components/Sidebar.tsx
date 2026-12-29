import React, { useMemo, useRef, useState } from 'react';
import {
  Users,
  Gift,
  History,
  Bookmark,
  Upload,
  Download,
  RotateCcw,
  Trash2,
  Plus,
  Copy,
  Save,
  Search,
  ImagePlus,
  X,
  ArrowUpNarrowWide,
  ArrowDownWideNarrow,
} from 'lucide-react';
import {
  MODE_LABELS,
  type DrawRecord,
  type EventPreset,
  type Participant,
  type Prize,
  type PrizeOrder,
  type ThemeId,
} from '../types';
import {
  downloadTemplateExcel,
  exportHistoryExcel,
  importExcelFile,
  parseTextParticipants,
} from '../utils/excel';
import { uid } from '../utils/random';

export type SidebarTab = 'list' | 'prizes' | 'history' | 'presets';

interface SidebarProps {
  open: boolean;
  tab: SidebarTab;
  onTabChange: (t: SidebarTab) => void;
  participants: Participant[];
  onParticipantsChange: (list: Participant[]) => void;
  prizes: Prize[];
  orderedPrizes: Prize[];
  prizeOrder: PrizeOrder;
  onPrizeOrderChange: (order: PrizeOrder) => void;
  selectedPrizeId: string | null;
  onSelectPrize: (id: string) => void;
  onPrizesChange: (list: Prize[]) => void;
  history: DrawRecord[];
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
  presets: EventPreset[];
  activePresetId: string;
  onLoadPreset: (preset: EventPreset) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  eventTitle: string;
  eventSubtitle: string;
  onEventMetaChange: (title: string, subtitle: string) => void;
  theme: ThemeId;
  companyLogo: string | null;
  onLogoUpload: (file: File) => void;
  onRemoveLogo: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onClose: () => void;
  notify: (msg: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  tab,
  onTabChange,
  participants,
  onParticipantsChange,
  prizes,
  orderedPrizes,
  prizeOrder,
  onPrizeOrderChange,
  selectedPrizeId,
  onSelectPrize,
  onPrizesChange,
  history,
  onDeleteHistoryItem,
  onClearHistory,
  presets,
  activePresetId,
  onLoadPreset,
  onSavePreset,
  onDeletePreset,
  eventTitle,
  eventSubtitle,
  onEventMetaChange,
  companyLogo,
  onLogoUpload,
  onRemoveLogo,
  onExportBackup,
  onImportBackup,
  onClose,
  notify,
}) => {
  const [search, setSearch] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [newPrizeTier, setNewPrizeTier] = useState('');
  const [newPrizeName, setNewPrizeName] = useState('');
  const [newPrizeQty, setNewPrizeQty] = useState(1);
  const [newPrizeBatch, setNewPrizeBatch] = useState(1);

  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const activeCount = useMemo(
    () => participants.filter((p) => p.active).length,
    [participants]
  );

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q)
    );
  }, [participants, search]);

  const handlePasteImport = (replace: boolean) => {
    const parsed = parseTextParticipants(pasteText, replace ? 0 : participants.length);
    if (parsed.length === 0) {
      notify('Không tìm thấy tên hợp lệ để nhập');
      return;
    }
    onParticipantsChange(replace ? parsed : [...participants, ...parsed]);
    setPasteText('');
    setShowPasteBox(false);
    notify(`Đã nhập ${parsed.length} người (${replace ? 'thay thế' : 'thêm mới'})`);
  };

  const handleExcelUpload = async (file: File) => {
    try {
      const imported = await importExcelFile(file, 0);
      if (imported.length === 0) {
        notify('File không có dữ liệu hợp lệ');
        return;
      }
      onParticipantsChange(imported);
      notify(`Đã nhập ${imported.length} người từ Excel/CSV`);
    } catch {
      notify('Không đọc được file Excel/CSV');
    }
  };

  const handleAddPrize = () => {
    if (!newPrizeName.trim()) {
      notify('Vui lòng nhập tên giải thưởng');
      return;
    }
    const qty = Math.max(1, Math.round(newPrizeQty || 1));
    const batch = Math.max(1, Math.min(qty, Math.round(newPrizeBatch || 1)));
    const created: Prize = {
      id: uid('prize'),
      tier: newPrizeTier.trim() || 'Giải thưởng',
      name: newPrizeName.trim(),
      totalQuantity: qty,
      remainingQuantity: qty,
      batchSize: batch,
      description: '',
    };
    onPrizesChange([...prizes, created]);
    onSelectPrize(created.id);
    setNewPrizeTier('');
    setNewPrizeName('');
    setNewPrizeQty(1);
    setNewPrizeBatch(1);
    notify(`Đã thêm "${created.name}"`);
  };

  const handleCopyHistory = async () => {
    if (history.length === 0) {
      notify('Chưa có lịch sử trúng giải');
      return;
    }
    const lines = [`🎉 KẾT QUẢ BỐC THĂM — ${eventTitle}`];
    history.forEach((h, idx) => {
      const names = h.winners
        .map((w) => `${w.name}${w.code ? ` (${w.code})` : ''}`)
        .join(', ');
      lines.push(`${idx + 1}. [${h.prizeName}] ${names}`);
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      notify('Đã sao chép kết quả (dán ngay vào Zalo/Slack)');
    } catch {
      notify('Không thể truy cập clipboard');
    }
  };

  return (
    <aside className={`sidebar ${open ? '' : 'collapsed'}`} aria-label="Bảng quản lý dữ liệu">
      <div className="sidebar-mobile-header">
        <span className="sidebar-mobile-title">Quản lý sự kiện</span>
        <button
          id="btn-close-sidebar-mobile"
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onClose}
        >
          <X size={15} /> Đóng
        </button>
      </div>
      <div className="sidebar-tabs" role="tablist">
        <button
          id="sidebar-tab-list"
          type="button"
          className={`sidebar-tab ${tab === 'list' ? 'active' : ''}`}
          onClick={() => onTabChange('list')}
        >
          <Users size={16} />
          <span>Danh sách</span>
        </button>
        <button
          id="sidebar-tab-prizes"
          type="button"
          className={`sidebar-tab ${tab === 'prizes' ? 'active' : ''}`}
          onClick={() => onTabChange('prizes')}
        >
          <Gift size={16} />
          <span>Giải ({prizes.length})</span>
        </button>
        <button
          id="sidebar-tab-history"
          type="button"
          className={`sidebar-tab ${tab === 'history' ? 'active' : ''}`}
          onClick={() => onTabChange('history')}
        >
          <History size={16} />
          <span>Lịch sử ({history.length})</span>
        </button>
        <button
          id="sidebar-tab-presets"
          type="button"
          className={`sidebar-tab ${tab === 'presets' ? 'active' : ''}`}
          onClick={() => onTabChange('presets')}
        >
          <Bookmark size={16} />
          <span>Kịch bản</span>
        </button>
      </div>

      {/* TAB 1: DANH SÁCH NGƯỜI THAM GIA */}
      {tab === 'list' && (
        <div className="sidebar-body">
          <div className="sidebar-row" style={{ flexWrap: 'wrap' }}>
            <button
              id="btn-open-paste"
              type="button"
              className="btn btn-primary btn-sm"
              style={{ flex: 1 }}
              onClick={() => setShowPasteBox((v) => !v)}
            >
              <Plus size={14} /> Dán nhanh
            </button>
            <button
              id="btn-import-excel"
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ flex: 1 }}
              onClick={() => excelInputRef.current?.click()}
            >
              <Upload size={14} /> Nhập Excel
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-icon"
              title="Tải file Excel mẫu"
              onClick={downloadTemplateExcel}
            >
              <Download size={14} />
            </button>
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleExcelUpload(file);
                e.target.value = '';
              }}
            />
          </div>

          {showPasteBox && (
            <div className="panel-card">
              <div style={{ fontSize: 12, fontWeight: 700 }}>
                Dán từ Excel/Sheets hoặc mỗi dòng 1 tên
              </div>
              <textarea
                id="textarea-paste-participants"
                className="field-textarea"
                placeholder={'VD:\nNV025\tNguyễn An\tKỹ thuật\t1\nTrần Bình, Marketing, 2\nLê Chi'}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
              <div className="sidebar-row">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => handlePasteImport(false)}
                >
                  Thêm vào DS
                </button>
                <button
                  type="button"
                  className="btn btn-accent2 btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => handlePasteImport(true)}
                >
                  Thay thế DS
                </button>
              </div>
            </div>
          )}

          <div className="sidebar-row">
            <div style={{ position: 'relative', flex: 1 }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: 9,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--ink-muted)',
                }}
              />
              <input
                className="field-input"
                style={{ paddingLeft: 29 }}
                placeholder="Tìm tên, mã NV, phòng ban..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-icon"
              title="Khôi phục tất cả về trạng thái chờ quay"
              onClick={() => {
                onParticipantsChange(participants.map((p) => ({ ...p, active: true })));
                notify('Đã khôi phục tất cả người tham gia');
              }}
            >
              <RotateCcw size={14} />
            </button>
          </div>

          <div style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 600, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
            Đang chọn quay: <strong style={{ color: 'var(--ink-primary)' }}>{activeCount}</strong> /{' '}
            {participants.length} người · Số bên phải là <strong style={{ color: 'var(--ink-primary)' }}>trọng số</strong>
          </div>

          <div className="list-stack">
            {filteredParticipants.map((p) => (
              <div
                key={p.id}
                className={`participant-item ${p.active ? '' : 'inactive'}`}
              >
                <input
                  type="checkbox"
                  checked={p.active}
                  title="Bật/tắt khỏi vòng quay"
                  style={{ accentColor: 'var(--accent)' }}
                  onChange={(e) =>
                    onParticipantsChange(
                      participants.map((it) =>
                        it.id === p.id ? { ...it, active: e.target.checked } : it
                      )
                    )
                  }
                />
                <div className="participant-main">
                  <div className="participant-name">{p.name}</div>
                  <div className="participant-meta">
                    <span>{p.code}</span>
                    {p.department && <span>· {p.department}</span>}
                  </div>
                </div>
                <input
                  type="number"
                  min={1}
                  max={99}
                  className="weight-input"
                  value={p.weight}
                  title="Trọng số / số phiếu bốc thăm"
                  onChange={(e) => {
                    const w = Math.max(1, Math.min(99, Number(e.target.value) || 1));
                    onParticipantsChange(
                      participants.map((it) => (it.id === p.id ? { ...it, weight: w } : it))
                    );
                  }}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  title="Xóa người này"
                  onClick={() =>
                    onParticipantsChange(participants.filter((it) => it.id !== p.id))
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
            {filteredParticipants.length === 0 && (
              <div className="helper-note">Chưa có người phù hợp. Hãy dán nhanh hoặc nhập file Excel.</div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CƠ CẤU GIẢI THƯỞNG */}
      {tab === 'prizes' && (
        <div className="sidebar-body">
          <div className="panel-card">
            <div style={{ fontSize: 12.5, fontWeight: 800 }}>Thêm giải thưởng mới</div>
            <div className="form-grid-2">
              <label className="field-label">
                Hạng giải
                <input
                  className="field-input"
                  placeholder="Giải Ba"
                  value={newPrizeTier}
                  onChange={(e) => setNewPrizeTier(e.target.value)}
                />
              </label>
              <label className="field-label">
                Tên phần thưởng
                <input
                  className="field-input"
                  placeholder="Voucher 500k"
                  value={newPrizeName}
                  onChange={(e) => setNewPrizeName(e.target.value)}
                />
              </label>
            </div>
            <div className="form-grid-2">
              <label className="field-label">
                Tổng SL giải
                <input
                  type="number"
                  min={1}
                  className="field-input"
                  value={newPrizeQty}
                  onChange={(e) => setNewPrizeQty(Number(e.target.value) || 1)}
                />
              </label>
              <label className="field-label">
                Quay mỗi lượt (SL)
                <input
                  type="number"
                  min={1}
                  max={20}
                  className="field-input"
                  value={newPrizeBatch}
                  onChange={(e) => setNewPrizeBatch(Number(e.target.value) || 1)}
                />
              </label>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleAddPrize}>
              <Plus size={14} /> Thêm giải
            </button>
          </div>

          <div className="sidebar-row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <span className="sidebar-section-title">Cơ cấu giải hiện tại</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onPrizesChange(prizes.map((p) => ({ ...p, remainingQuantity: p.totalQuantity })));
                const firstInOrder = orderedPrizes[0];
                if (firstInOrder) onSelectPrize(firstInOrder.id);
                notify('Đã đặt lại số lượng tất cả giải');
              }}
            >
              <RotateCcw size={12} /> Đặt lại SL
            </button>
          </div>

          <div className="segmented" role="group" aria-label="Thứ tự trao giải" style={{ width: '100%' }}>
            <button
              id="btn-order-desc"
              type="button"
              className={prizeOrder === 'desc' ? 'active' : ''}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => onPrizeOrderChange('desc')}
            >
              <ArrowDownWideNarrow size={13} /> Cao → Thấp
            </button>
            <button
              id="btn-order-asc"
              type="button"
              className={prizeOrder === 'asc' ? 'active' : ''}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => onPrizeOrderChange('asc')}
            >
              <ArrowUpNarrowWide size={13} /> Thấp → Cao
            </button>
          </div>

          <div className="list-stack">
            {orderedPrizes.map((pr, idx) => (
              <div
                key={pr.id}
                className={`panel-card ${selectedPrizeId === pr.id ? 'selected' : ''}`}
                onClick={() => onSelectPrize(pr.id)}
                style={{ cursor: 'pointer' }}
              >
                <div className="panel-card-head">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase' }}>
                      #{idx + 1} · {pr.tier || 'Giải thưởng'}
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 800 }}>{pr.name}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title="Xóa giải"
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = prizes.filter((it) => it.id !== pr.id);
                      onPrizesChange(next);
                      if (selectedPrizeId === pr.id && next[0]) onSelectPrize(next[0].id);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className="form-grid-3" onClick={(e) => e.stopPropagation()}>
                  <label className="field-label">
                    Còn lại
                    <input
                      type="number"
                      min={0}
                      max={pr.totalQuantity}
                      className="field-input"
                      value={pr.remainingQuantity}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(pr.totalQuantity, Number(e.target.value) || 0));
                        onPrizesChange(
                          prizes.map((it) => (it.id === pr.id ? { ...it, remainingQuantity: val } : it))
                        );
                      }}
                    />
                  </label>
                  <label className="field-label">
                    Tổng SL
                    <input
                      type="number"
                      min={1}
                      className="field-input"
                      value={pr.totalQuantity}
                      onChange={(e) => {
                        const total = Math.max(1, Number(e.target.value) || 1);
                        onPrizesChange(
                          prizes.map((it) =>
                            it.id === pr.id
                              ? { ...it, totalQuantity: total, remainingQuantity: Math.min(it.remainingQuantity, total) }
                              : it
                          )
                        );
                      }}
                    />
                  </label>
                  <label className="field-label">
                    Mỗi lượt
                    <input
                      type="number"
                      min={1}
                      max={20}
                      className="field-input"
                      value={pr.batchSize}
                      onChange={(e) => {
                        const batch = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                        onPrizesChange(
                          prizes.map((it) => (it.id === pr.id ? { ...it, batchSize: batch } : it))
                        );
                      }}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: LỊCH SỬ TRÚNG GIẢI */}
      {tab === 'history' && (
        <div className="sidebar-body">
          <div className="sidebar-row" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ flex: 1 }}
              onClick={handleCopyHistory}
            >
              <Copy size={13} /> Copy Zalo
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ flex: 1 }}
              disabled={history.length === 0}
              onClick={() => {
                exportHistoryExcel(history, eventTitle);
                notify('Đã xuất file Excel lịch sử trúng giải');
              }}
            >
              <Download size={13} /> Xuất Excel
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm btn-icon"
              title="Xóa toàn bộ lịch sử"
              disabled={history.length === 0}
              onClick={() => {
                onClearHistory();
                notify('Đã xóa lịch sử trúng giải');
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>

          {history.length === 0 ? (
            <div className="helper-note">
              Chưa có lượt trúng giải nào được xác nhận. Sau mỗi lượt quay/mở quà, nhấn <strong>Xác nhận trúng giải</strong> để lưu vào đây.
            </div>
          ) : (
            <div className="list-stack">
              {history.map((item) => (
                <div key={item.id} className="panel-card">
                  <div className="panel-card-head">
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--accent)' }}>
                        {item.prizeName}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {new Date(item.timestamp).toLocaleTimeString('vi-VN')} · {MODE_LABELS[item.mode]}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      title="Xóa dòng này"
                      onClick={() => onDeleteHistoryItem(item.id)}
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.45 }}>
                    {item.winners.map((w, idx) => (
                      <div key={`${item.id}-${w.participantId}-${idx}`}>
                        {w.name}{' '}
                        <span style={{ fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 500 }}>
                          {w.code ? `(${w.code})` : ''} {w.department ? `· ${w.department}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: KỊCH BẢN & THƯƠNG HIỆU */}
      {tab === 'presets' && (
        <div className="sidebar-body">
          <div className="panel-card">
            <div style={{ fontSize: 12.5, fontWeight: 800 }}>Thương hiệu sự kiện</div>
            <label className="field-label">
              Tiêu đề sự kiện
              <input
                className="field-input"
                value={eventTitle}
                onChange={(e) => onEventMetaChange(e.target.value, eventSubtitle)}
              />
            </label>
            <label className="field-label">
              Phụ đề
              <input
                className="field-input"
                value={eventSubtitle}
                onChange={(e) => onEventMetaChange(eventTitle, e.target.value)}
              />
            </label>
            <div className="logo-preview-box">
              {companyLogo ? (
                <img src={companyLogo} alt="Logo" />
              ) : (
                <div style={{ fontSize: 12, color: 'var(--ink-muted)', flex: 1 }}>
                  Chưa có logo công ty
                </div>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => logoInputRef.current?.click()}
              >
                <ImagePlus size={13} /> Tải logo
              </button>
              {companyLogo && (
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  title="Gỡ logo"
                  onClick={onRemoveLogo}
                >
                  <X size={14} />
                </button>
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onLogoUpload(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="panel-card">
            <div style={{ fontSize: 12.5, fontWeight: 800 }}>Lưu kịch bản hiện tại</div>
            <div className="sidebar-row">
              <input
                className="field-input"
                placeholder="VD: Tất niên Khối KT"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const name = presetName.trim() || `${eventTitle} (Mới)`;
                  onSavePreset(name);
                  setPresetName('');
                }}
              >
                <Save size={14} /> Lưu
              </button>
            </div>
          </div>

          <div className="sidebar-section-title">Kịch bản đã lưu</div>
          <div className="list-stack">
            {presets.map((pr) => (
              <div
                key={pr.id}
                className={`panel-card ${activePresetId === pr.id ? 'selected' : ''}`}
              >
                <div className="panel-card-head">
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800 }}>{pr.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      {pr.participants.length} người · {pr.prizes.length} giải
                    </div>
                  </div>
                  <div className="sidebar-row">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onLoadPreset(pr)}
                    >
                      Mở
                    </button>
                    {!pr.builtIn && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        title="Xóa kịch bản"
                        onClick={() => onDeletePreset(pr.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="sidebar-section-title">Sao lưu JSON (Offline)</div>
          <div className="sidebar-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ flex: 1 }}
              onClick={onExportBackup}
            >
              <Download size={13} /> Xuất JSON
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ flex: 1 }}
              onClick={() => backupInputRef.current?.click()}
            >
              <Upload size={13} /> Nhập JSON
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept=".json"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      )}
    </aside>
  );
};
