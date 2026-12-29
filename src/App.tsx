import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minimize2, Volume2, VolumeX, PanelRightOpen, Play } from 'lucide-react';
import { Header } from './components/Header';
import { PrizeBar } from './components/PrizeBar';
import { Sidebar, type SidebarTab } from './components/Sidebar';
import { WinnerModal } from './components/WinnerModal';
import { WheelMode } from './components/modes/WheelMode';
import { SlotReelMode } from './components/modes/SlotReelMode';
import { MysteryWallMode } from './components/modes/MysteryWallMode';
import { CardScratchMode } from './components/modes/CardScratchMode';
import { MascotRaceMode } from './components/modes/MascotRaceMode';
import { TeamSecretSantaMode } from './components/modes/TeamSecretSantaMode';
import {
  MODE_LABELS,
  type DrawRecord,
  type EventPreset,
  type GameMode,
  type Participant,
  type PendingWinnerReveal,
  type PersistedAppState,
  type Prize,
  type PrizeOrder,
  type ThemeId,
} from './types';
import { clonePreset } from './data/presets';
import { loadAppState, resizeLogoFile, saveAppState } from './utils/storage';
import { launchConfetti } from './utils/confetti';
import { playFanfare, setSoundEnabled } from './utils/sound';
import { uid } from './utils/random';

export function App() {
  const [state, setState] = useState<PersistedAppState>(() => loadAppState());
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > 960 : true
  );
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('list');
  const [stageMode, setStageMode] = useState<boolean>(false);
  const [pendingReveal, setPendingReveal] = useState<PendingWinnerReveal | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [triggerCount, setTriggerCount] = useState<number>(0);

  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Persist state to localStorage
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Apply theme attribute to <html>
  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
  }, [state.settings.theme]);

  // Apply sound flag
  useEffect(() => {
    setSoundEnabled(state.settings.soundEnabled);
  }, [state.settings.soundEnabled]);

  // Apply stage-mode body class
  useEffect(() => {
    document.body.classList.toggle('stage-mode', stageMode);
    return () => document.body.classList.remove('stage-mode');
  }, [stageMode]);

  const enterStageMode = useCallback(() => {
    setStageMode(true);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // Ignore fullscreen denial in sandboxed iframes
    }
  }, []);

  const exitStageMode = useCallback(() => {
    setStageMode(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // Ignore
    }
  }, []);

  // Global keyboard shortcuts: Space, F, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (pendingReveal) {
          setPendingReveal(null);
        } else if (stageMode) {
          exitStageMode();
        }
        return;
      }

      if (isEditing) return;

      if (e.code === 'Space' && !pendingReveal) {
        if (state.mode === 'wheel' || state.mode === 'slot' || state.mode === 'race') {
          e.preventDefault();
          setTriggerCount((c) => c + 1);
        }
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        if (stageMode) exitStageMode();
        else enterStageMode();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enterStageMode, exitStageMode, pendingReveal, stageMode, state.mode]);

  const activeParticipants = useMemo(
    () => state.participants.filter((p) => p.active),
    [state.participants]
  );

  const orderedPrizes = useMemo(
    () => (state.settings.prizeOrder === 'asc' ? [...state.prizes].reverse() : state.prizes),
    [state.prizes, state.settings.prizeOrder]
  );

  const selectedPrize = useMemo(() => {
    if (orderedPrizes.length === 0) return null;
    return orderedPrizes.find((p) => p.id === state.selectedPrizeId) ?? orderedPrizes[0];
  }, [orderedPrizes, state.selectedPrizeId]);

  const handlePrizeOrderChange = useCallback(
    (order: PrizeOrder) => {
      setState((prev) => {
        const nextOrdered = order === 'asc' ? [...prev.prizes].reverse() : prev.prizes;
        const firstAvail = nextOrdered.find((p) => p.remainingQuantity > 0) ?? nextOrdered[0];
        return {
          ...prev,
          selectedPrizeId: firstAvail?.id ?? null,
          settings: { ...prev.settings, prizeOrder: order },
        };
      });
      notify(
        order === 'asc'
          ? 'Thứ tự quay giải: Từ thấp đến cao'
          : 'Thứ tự quay giải: Từ cao xuống thấp'
      );
    },
    [notify]
  );

  const handleCelebrate = useCallback(
    (grand: boolean) => {
      launchConfetti(state.settings.theme, grand ? 'grand' : 'normal');
    },
    [state.settings.theme]
  );

  const recordDraw = useCallback(
    (
      mode: GameMode,
      winners: Participant[],
      prizeId?: string,
      prizeName?: string,
      isPrizeDraw = false
    ) => {
      const winnerIds = new Set(winners.map((w) => w.id));
      const newRecord: DrawRecord = {
        id: uid('draw'),
        timestamp: new Date().toISOString(),
        mode,
        prizeId,
        prizeName: prizeName || MODE_LABELS[mode],
        winners: winners.map((w) => ({
          participantId: w.id,
          name: w.name,
          code: w.code,
          department: w.department,
        })),
      };

      setState((prev) => {
        const nextParticipants =
          prev.settings.autoRemoveWinner && !isPrizeDraw
            ? prev.participants.map((p) => (winnerIds.has(p.id) ? { ...p, active: false } : p))
            : prev.participants;

        const nextPrizes = prizeId
          ? prev.prizes.map((pr) =>
              pr.id === prizeId
                ? { ...pr, remainingQuantity: Math.max(0, pr.remainingQuantity - winners.length) }
                : pr
            )
          : prev.prizes;

        let nextSelectedPrizeId = prev.selectedPrizeId;
        if (prizeId) {
          const updated = nextPrizes.find((pr) => pr.id === prizeId);
          if (updated && updated.remainingQuantity === 0) {
            const orderedNext =
              prev.settings.prizeOrder === 'asc' ? [...nextPrizes].reverse() : nextPrizes;
            const nextAvail = orderedNext.find((pr) => pr.remainingQuantity > 0);
            if (nextAvail) nextSelectedPrizeId = nextAvail.id;
          }
        }

        return {
          ...prev,
          participants: nextParticipants,
          prizes: nextPrizes,
          selectedPrizeId: nextSelectedPrizeId,
          history: [newRecord, ...prev.history],
        };
      });
    },
    []
  );

  const handleWinnerPicked = useCallback(
    (reveal: PendingWinnerReveal) => {
      const isGrand = (reveal.prizeName || '').toLowerCase().includes('đặc biệt');
      setPendingReveal(reveal);
      playFanfare(isGrand);
      handleCelebrate(isGrand);
    },
    [handleCelebrate]
  );

  const handleConfirmModal = () => {
    if (!pendingReveal) return;
    recordDraw(
      pendingReveal.mode,
      pendingReveal.winners,
      pendingReveal.prizeId,
      pendingReveal.prizeName,
      pendingReveal.isPrizeDraw
    );
    notify(`Đã lưu kết quả: ${pendingReveal.winners.map((w) => w.name).join(', ')}`);
    setPendingReveal(null);
  };

  const handleLogoUpload = async (file: File) => {
    try {
      const dataUrl = await resizeLogoFile(file);
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, companyLogo: dataUrl },
      }));
      notify('Đã cập nhật logo công ty');
    } catch {
      notify('Không thể đọc file logo');
    }
  };

  const handleLoadPreset = (preset: EventPreset) => {
    const cloned = clonePreset(preset);
    setState((prev) => {
      const initialPrize =
        prev.settings.prizeOrder === 'asc'
          ? cloned.prizes[cloned.prizes.length - 1]
          : cloned.prizes[0];
      return {
        ...prev,
        activePresetId: cloned.id,
        participants: cloned.participants,
        prizes: cloned.prizes,
        selectedPrizeId: initialPrize?.id ?? null,
        settings: {
          ...prev.settings,
          theme: cloned.theme,
          eventTitle: cloned.eventTitle,
          eventSubtitle: cloned.eventSubtitle,
        },
      };
    });
    notify(`Đã mở kịch bản "${cloned.name}"`);
  };

  const handleSavePreset = (name: string) => {
    const preset: EventPreset = {
      id: uid('preset'),
      name,
      eventTitle: state.settings.eventTitle,
      eventSubtitle: state.settings.eventSubtitle,
      theme: state.settings.theme,
      builtIn: false,
      participants: state.participants.map((p) => ({ ...p })),
      prizes: state.prizes.map((pr) => ({ ...pr })),
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      activePresetId: preset.id,
      presets: [preset, ...prev.presets],
    }));
    notify(`Đã lưu kịch bản "${name}"`);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quay-may-man-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Đã xuất file sao lưu JSON');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<PersistedAppState>;
      if (!Array.isArray(parsed.participants) || !Array.isArray(parsed.prizes)) {
        notify('File sao lưu JSON không đúng định dạng');
        return;
      }
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...(parsed.settings ?? {}) },
        participants: parsed.participants ?? prev.participants,
        prizes: parsed.prizes ?? prev.prizes,
        selectedPrizeId: parsed.selectedPrizeId ?? parsed.prizes?.[0]?.id ?? null,
        history: Array.isArray(parsed.history) ? parsed.history : prev.history,
        presets: Array.isArray(parsed.presets) && parsed.presets.length > 0 ? parsed.presets : prev.presets,
      }));
      notify('Đã khôi phục dữ liệu từ file JSON');
    } catch {
      notify('Lỗi đọc file JSON sao lưu');
    }
  };

  return (
    <div className="app-shell">
      <Header
        mode={state.mode}
        onModeChange={(mode: GameMode) => setState((prev) => ({ ...prev, mode }))}
        theme={state.settings.theme}
        onThemeChange={(theme: ThemeId) =>
          setState((prev) => ({ ...prev, settings: { ...prev.settings, theme } }))
        }
        eventTitle={state.settings.eventTitle}
        eventSubtitle={state.settings.eventSubtitle}
        onEventTitleChange={(eventTitle) =>
          setState((prev) => ({ ...prev, settings: { ...prev.settings, eventTitle } }))
        }
        companyLogo={state.settings.companyLogo}
        onLogoUpload={handleLogoUpload}
        soundEnabled={state.settings.soundEnabled}
        onToggleSound={() =>
          setState((prev) => ({
            ...prev,
            settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled },
          }))
        }
        onEnterStageMode={enterStageMode}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
      />

      <main className="workspace">
        <div className="stage-column">
          {/* Shown only in Stage Presentation / LED Mode */}
          <div className="stage-mode-title">
            {state.settings.companyLogo && (
              <img src={state.settings.companyLogo} alt="Logo công ty" />
            )}
            <div style={{ textAlign: 'center' }}>
              <h1>{state.settings.eventTitle}</h1>
              {state.settings.eventSubtitle && <p>{state.settings.eventSubtitle}</p>}
            </div>
          </div>

          {state.mode !== 'teams' && (
            <PrizeBar
              prizes={orderedPrizes}
              selectedPrizeId={selectedPrize?.id ?? null}
              onSelectPrize={(selectedPrizeId) =>
                setState((prev) => ({ ...prev, selectedPrizeId }))
              }
              prizeOrder={state.settings.prizeOrder}
              onTogglePrizeOrder={() =>
                handlePrizeOrderChange(state.settings.prizeOrder === 'desc' ? 'asc' : 'desc')
              }
              activeCount={activeParticipants.length}
              totalCount={state.participants.length}
              autoRemoveWinner={state.settings.autoRemoveWinner}
              onToggleAutoRemove={(autoRemoveWinner) =>
                setState((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, autoRemoveWinner },
                }))
              }
            />
          )}

          <section className="stage-surface" aria-label={MODE_LABELS[state.mode]}>
            {state.mode === 'wheel' && (
              <WheelMode
                activeParticipants={activeParticipants}
                selectedPrize={selectedPrize}
                theme={state.settings.theme}
                spinDurationSec={state.settings.spinDurationSec}
                onSpinDurationChange={(spinDurationSec) =>
                  setState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, spinDurationSec },
                  }))
                }
                onWinnerPicked={handleWinnerPicked}
                triggerCount={triggerCount}
                modalOpen={Boolean(pendingReveal)}
                notify={notify}
              />
            )}

            {state.mode === 'slot' && (
              <SlotReelMode
                activeParticipants={activeParticipants}
                selectedPrize={selectedPrize}
                onConfirmWinners={(winners, prize) => {
                  recordDraw(
                    'slot',
                    winners,
                    prize?.id,
                    prize ? `${prize.tier ? `${prize.tier} — ` : ''}${prize.name}` : 'Quay số sân khấu'
                  );
                  notify(`Đã lưu ${winners.length} người trúng giải!`);
                }}
                onCelebrate={handleCelebrate}
                triggerCount={triggerCount}
                modalOpen={Boolean(pendingReveal)}
                notify={notify}
              />
            )}

            {state.mode === 'mystery' && (
              <MysteryWallMode
                activeParticipants={activeParticipants}
                prizes={state.prizes}
                selectedPrize={selectedPrize}
                onWinnerPicked={handleWinnerPicked}
                notify={notify}
              />
            )}

            {state.mode === 'cards' && (
              <CardScratchMode
                activeParticipants={activeParticipants}
                selectedPrize={selectedPrize}
                onWinnerPicked={handleWinnerPicked}
                onCelebrate={handleCelebrate}
                notify={notify}
              />
            )}

            {state.mode === 'race' && (
              <MascotRaceMode
                activeParticipants={activeParticipants}
                selectedPrize={selectedPrize}
                onWinnerPicked={handleWinnerPicked}
                triggerCount={triggerCount}
                modalOpen={Boolean(pendingReveal)}
                notify={notify}
              />
            )}

            {state.mode === 'teams' && (
              <TeamSecretSantaMode participants={state.participants} notify={notify} />
            )}
          </section>
        </div>

        {sidebarOpen && !stageMode && (
          <div
            className="sidebar-backdrop"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <Sidebar
          open={sidebarOpen}
          tab={sidebarTab}
          onTabChange={setSidebarTab}
          onClose={() => setSidebarOpen(false)}
          participants={state.participants}
          onParticipantsChange={(participants: Participant[]) =>
            setState((prev) => ({ ...prev, participants }))
          }
          prizes={state.prizes}
          orderedPrizes={orderedPrizes}
          prizeOrder={state.settings.prizeOrder}
          onPrizeOrderChange={handlePrizeOrderChange}
          selectedPrizeId={selectedPrize?.id ?? null}
          onSelectPrize={(selectedPrizeId) =>
            setState((prev) => ({ ...prev, selectedPrizeId }))
          }
          onPrizesChange={(prizes: Prize[]) => setState((prev) => ({ ...prev, prizes }))}
          history={state.history}
          onDeleteHistoryItem={(id) =>
            setState((prev) => ({
              ...prev,
              history: prev.history.filter((h) => h.id !== id),
            }))
          }
          onClearHistory={() => setState((prev) => ({ ...prev, history: [] }))}
          presets={state.presets}
          activePresetId={state.activePresetId}
          onLoadPreset={handleLoadPreset}
          onSavePreset={handleSavePreset}
          onDeletePreset={(id) =>
            setState((prev) => ({
              ...prev,
              presets: prev.presets.filter((pr) => pr.id !== id),
            }))
          }
          eventTitle={state.settings.eventTitle}
          eventSubtitle={state.settings.eventSubtitle}
          onEventMetaChange={(eventTitle, eventSubtitle) =>
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, eventTitle, eventSubtitle },
            }))
          }
          theme={state.settings.theme}
          companyLogo={state.settings.companyLogo}
          onLogoUpload={handleLogoUpload}
          onRemoveLogo={() =>
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, companyLogo: null },
            }))
          }
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          notify={notify}
        />
      </main>

      {stageMode && (
        <div className="stage-floating-bar">
          {(state.mode === 'wheel' || state.mode === 'slot' || state.mode === 'race') && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setTriggerCount((c) => c + 1)}
            >
              <Play size={14} /> Quay (Space)
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm btn-icon"
            title="Âm thanh"
            onClick={() =>
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled },
              }))
            }
          >
            {state.settings.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
          <button
            id="btn-exit-stage-mode"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={exitStageMode}
          >
            <Minimize2 size={14} /> Thoát sân khấu (Esc)
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon"
            title="Mở bảng quản lý"
            onClick={() => {
              exitStageMode();
              setSidebarOpen(true);
            }}
          >
            <PanelRightOpen size={14} />
          </button>
        </div>
      )}

      {pendingReveal && (
        <WinnerModal
          reveal={pendingReveal}
          onConfirm={handleConfirmModal}
          onReject={() => setPendingReveal(null)}
        />
      )}

      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
