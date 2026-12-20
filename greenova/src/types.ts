export type TabId = 'home' | 'donate' | 'market' | 'events';

export type WasteKey =
  | 'plastic'
  | 'paper'
  | 'cardboard'
  | 'glass'
  | 'metal'
  | 'organic'
  | 'ewaste'
  | 'battery'
  | 'other';

export type CapCategory = 'disposal' | 'truck' | 'bill' | 'packaging' | 'handover';

export interface WasteCategoryDef {
  key: WasteKey;
  name: string;
  bin: string;
  tip: string;
  idea: string;
  points: number;
  accentClass: string;
  surfaceClass: string;
}

export interface DonationCenter {
  id: string;
  name: string;
  distance: string;
  hours: string;
  accepts: 'Clothes' | 'Stationery' | 'Both';
}

export interface PendingDonation {
  id: string;
  type: 'Clothes' | 'Stationery';
  itemLabel: string;
  centerName: string;
  centerDistance: string;
  points: number;
  code: string;
  createdAt: string;
}

export interface MarketProduct {
  id: string;
  name: string;
  cost: number;
  category: 'Kitchen' | 'Everyday' | 'Home';
  description: string;
  image: string;
}

export interface RedemptionRecord {
  id: string;
  productId: string;
  productName: string;
  cost: number;
  voucherCode: string;
  redeemedAt: string;
}

export interface CommunityEvent {
  id: string;
  title: string;
  schedule: string;
  venue: string;
  category: string;
  description: string;
}

export interface ActivityEntry {
  id: string;
  title: string;
  category: string;
  pointsDelta: number;
  timestamp: string;
  note?: string;
}

export interface ActiveHandover {
  code: string;
  createdAt: string;
}

export interface DailyProgress {
  dateKey: string;
  byCategory: Record<CapCategory, number>;
}

export interface GreenovaState {
  points: number;
  actions: number;
  streak: number;
  lastActiveDay: string | null;
  city: string;
  demoMode: boolean;
  daily: DailyProgress;
  pendingDonations: PendingDonation[];
  redemptions: RedemptionRecord[];
  rsvpedEventIds: string[];
  activity: ActivityEntry[];
  activeHandover: ActiveHandover | null;
}

export interface ImagePayload {
  data: string;
  mimeType: string;
}

export interface WasteScanResponse {
  item: string;
  category: WasteKey | 'none';
  tip: string;
  idea: string;
}

export interface VerifyDisposalResponse {
  verified: boolean;
  reason: string;
}

export interface TruckScanResponse {
  size: 'small' | 'medium' | 'large' | 'none';
  description: string;
}

export interface BillScanResponse {
  ecoItems: string[];
  harmfulItems: string[];
  summary: string;
}

export interface PackagingScanResponse {
  verdict: 'eco' | 'plastic' | 'unclear';
  materials: string[];
  note: string;
}

export interface DonationScanResponse {
  type: 'clothes' | 'stationery' | 'none';
  itemLabel: string;
  note: string;
}
