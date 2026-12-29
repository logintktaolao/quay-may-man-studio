export type GameMode = 'wheel' | 'slot' | 'mystery' | 'cards' | 'race' | 'teams';

export type ThemeId = 'office' | 'gala' | 'tet' | 'teambuilding';

export interface Participant {
  id: string;
  name: string;
  code: string;
  department: string;
  weight: number;
  active: boolean;
}

export interface Prize {
  id: string;
  name: string;
  tier: string;
  totalQuantity: number;
  remainingQuantity: number;
  batchSize: number;
  description: string;
}

export interface WinnerSnapshot {
  participantId: string;
  name: string;
  code: string;
  department: string;
}

export interface DrawRecord {
  id: string;
  timestamp: string;
  mode: GameMode;
  prizeId?: string;
  prizeName: string;
  winners: WinnerSnapshot[];
}

export interface EventPreset {
  id: string;
  name: string;
  eventTitle: string;
  eventSubtitle: string;
  theme: ThemeId;
  builtIn?: boolean;
  participants: Participant[];
  prizes: Prize[];
  updatedAt: string;
}

export type PrizeOrder = 'desc' | 'asc';

export interface AppSettings {
  soundEnabled: boolean;
  autoRemoveWinner: boolean;
  spinDurationSec: number;
  prizeOrder: PrizeOrder;
  theme: ThemeId;
  eventTitle: string;
  eventSubtitle: string;
  companyLogo: string | null;
}

export interface PendingWinnerReveal {
  mode: GameMode;
  prizeId?: string;
  prizeName: string;
  winners: Participant[];
  /** Optional: label when prize itself was drawn (mystery/cards prize mode) */
  isPrizeDraw?: boolean;
  subtitle?: string;
}

export interface TeamResult {
  id: string;
  name: string;
  members: Participant[];
}

export interface SecretSantaPair {
  giver: Participant;
  receiver: Participant;
  viewed: boolean;
}

export interface PersistedAppState {
  version: number;
  settings: AppSettings;
  participants: Participant[];
  prizes: Prize[];
  selectedPrizeId: string | null;
  history: DrawRecord[];
  presets: EventPreset[];
  activePresetId: string;
  mode: GameMode;
}

export const MODE_LABELS: Record<GameMode, string> = {
  wheel: 'Vòng quay',
  slot: 'Quay số YEP',
  mystery: 'Bao lì xì',
  cards: 'Lật & Cào thẻ',
  race: 'Đua thú',
  teams: 'Chia đội & Santa',
};

export const THEME_META: Array<{
  id: ThemeId;
  label: string;
  swatch: string;
  accent: string;
}> = [
  { id: 'office', label: 'Văn phòng', swatch: '#F7F5F0', accent: '#0D7A5F' },
  { id: 'gala', label: 'Gala YEP', swatch: '#0A0F1A', accent: '#E5B85B' },
  { id: 'tet', label: 'Tết Lì Xì', swatch: '#78131F', accent: '#F4B942' },
  { id: 'teambuilding', label: 'Teambuilding', swatch: '#0B74B8', accent: '#F25C3B' },
];
