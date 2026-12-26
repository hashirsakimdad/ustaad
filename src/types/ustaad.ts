export type InspectionStatus =
  | 'fault_found'
  | 'need_better_photo'
  | 'nothing_wrong'
  | 'call_professional';

export type ConfidenceLevel = 'low' | 'medium' | 'high';

export type Box2D = [number, number, number, number];

export interface RepairStep {
  text_ur: string;
  checkable: boolean;
}

export interface UstaadResult {
  status: InspectionStatus;
  item_ur: string;
  fault_ur: string | null;
  confidence: ConfidenceLevel;
  box_2d: Box2D | null;
  photo_request_ur: string | null;
  safety_ur: string | null;
  tools_ur: string[];
  steps_ur: RepairStep[];
}

export interface FocusPoint {
  y: number;
  x: number;
}

export interface InspectionRecord {
  id: string;
  label: string;
  imageUrl: string;
  assetPath?: string;
  createdAt: string;
  source: 'preloaded' | 'live_ai';
  userNote?: string;
  correctionCount?: number;
  sampleAudioUrls?: Record<number, string>;
  result: UstaadResult;
}

export type StepCheckVerdict = 'done' | 'not_done' | 'unclear';

export interface StepCheckResult {
  result: StepCheckVerdict;
  confidence: ConfidenceLevel;
  what_changed_ur: string;
  correction_ur: string | null;
  photo_request_ur: string | null;
  box_2d: Box2D | null;
}

export interface StepCheckAttempt {
  stepIndex: number;
  photoDataUrl: string;
  checkedAt: string;
  isDemo?: boolean;
  check: StepCheckResult;
}
