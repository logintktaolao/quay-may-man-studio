import React, { useRef } from 'react';
import {
  Disc3,
  Dices,
  Gift,
  Layers,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Maximize2,
  PanelRightOpen,
  PanelRightClose,
  Sparkles,
} from 'lucide-react';
import { MODE_LABELS, THEME_META, type GameMode, type ThemeId } from '../types';

interface HeaderProps {
  mode: GameMode;
  onModeChange: (m: GameMode) => void;
  theme: ThemeId;
  onThemeChange: (t: ThemeId) => void;
  eventTitle: string;
  eventSubtitle: string;
  onEventTitleChange: (title: string) => void;
  companyLogo: string | null;
  onLogoUpload: (file: File) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onEnterStageMode: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

const MODE_ITEMS: Array<{ id: GameMode; icon: React.ReactNode }> = [
  { id: 'wheel', icon: <Disc3 size={15} /> },
  { id: 'slot', icon: <Dices size={15} /> },
  { id: 'mystery', icon: <Gift size={15} /> },
  { id: 'cards', icon: <Layers size={15} /> },
  { id: 'race', icon: <Trophy size={15} /> },
  { id: 'teams', icon: <Users size={15} /> },
];

export const Header: React.FC<HeaderProps> = ({
  mode,
  onModeChange,
  theme,
  onThemeChange,
  eventTitle,
  eventSubtitle,
  onEventTitleChange,
  companyLogo,
  onLogoUpload,
  soundEnabled,
  onToggleSound,
  onEnterStageMode,
  sidebarOpen,
  onToggleSidebar,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <header className="app-header">
      <div className="header-brand">
        <button
          id="btn-upload-logo-header"
          type="button"
          className="logo-btn"
          title="Nhấn để tải Logo công ty"
          onClick={() => logoInputRef.current?.click()}
        >
          {companyLogo ? (
            <img src={companyLogo} alt="Logo công ty" />
          ) : (
            <Sparkles size={19} color="var(--accent)" />
          )}
        </button>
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
        <div className="brand-text">
          <input
            id="input-event-title"
            className="event-title-input"
            value={eventTitle}
            onChange={(e) => onEventTitleChange(e.target.value)}
            aria-label="Tiêu đề sự kiện"
            title="Nhấn để sửa tiêu đề sự kiện"
          />
          <span className="event-subtitle">{eventSubtitle}</span>
        </div>
      </div>

      <nav className="mode-nav" aria-label="Thể loại bốc thăm">
        {MODE_ITEMS.map((item) => (
          <button
            key={item.id}
            id={`mode-tab-${item.id}`}
            type="button"
            className={`mode-tab ${mode === item.id ? 'active' : ''}`}
            onClick={() => onModeChange(item.id)}
          >
            {item.icon}
            <span>{MODE_LABELS[item.id]}</span>
          </button>
        ))}
      </nav>

      <div className="header-actions">
        <div className="theme-pills" role="group" aria-label="Chủ đề giao diện">
          {THEME_META.map((t) => (
            <button
              key={t.id}
              id={`theme-btn-${t.id}`}
              type="button"
              className={`theme-dot-btn ${theme === t.id ? 'active' : ''}`}
              title={`Chủ đề: ${t.label}`}
              aria-label={`Chủ đề ${t.label}`}
              style={{
                background: `linear-gradient(135deg, ${t.swatch} 50%, ${t.accent} 50%)`,
              }}
              onClick={() => onThemeChange(t.id)}
            />
          ))}
        </div>

        <button
          id="btn-toggle-sound"
          type="button"
          className={`icon-btn ${soundEnabled ? 'active' : ''}`}
          title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          onClick={onToggleSound}
        >
          {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>

        <button
          id="btn-stage-mode"
          type="button"
          className="icon-btn"
          title="Chế độ Chiếu Sân Khấu (phím F)"
          onClick={onEnterStageMode}
        >
          <Maximize2 size={15} />
          <span className="hide-sm">Sân khấu</span>
        </button>

        <button
          id="btn-toggle-sidebar"
          type="button"
          className={`icon-btn ${sidebarOpen ? 'active' : ''}`}
          title={sidebarOpen ? 'Ẩn bảng quản lý' : 'Mở bảng quản lý'}
          onClick={onToggleSidebar}
        >
          {sidebarOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
        </button>
      </div>
    </header>
  );
};
