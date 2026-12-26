import type {
  ConfidenceLevel,
  InspectionRecord,
  InspectionStatus,
  StepCheckResult,
  StepCheckVerdict,
} from '../types/ustaad';

/**
 * Single constant for the built-in 3D sample's "after" photo path.
 * Enables the saved demo check and finish screen with zero API calls.
 */
export const SAMPLE_AFTER_PHOTO_URL: string | null = '/assets/aistudio/sample_after.jpg';

/**
 * Offline Urdu voice audio clips stored in public/assets/sample-audio/.
 */
export const SAMPLE_AUDIO_URLS: Record<number, string> = {
  0: '/assets/sample-audio/step-1.wav',
  1: '/assets/sample-audio/step-2.wav',
  2: '/assets/sample-audio/step-3.wav',
  3: '/assets/sample-audio/step-4.wav',
  4: '/assets/sample-audio/step-5.wav',
};

/**
 * Saved demo "done" check result for the built-in 3D sample only.
 * Never shown until SAMPLE_AFTER_PHOTO_URL is configured, and never used for live photos.
 */
export const SAMPLE_DEMO_DONE_CHECK: StepCheckResult = {
  result: 'done',
  confidence: 'high',
  what_changed_ur: 'اوپری دایاں پیچ اب قبضے کے ساتھ پورا برابر اور مضبوط کس گیا ہے۔',
  correction_ur: null,
  photo_request_ur: null,
  box_2d: null,
};

export const ATTACHED_HINGE_INSPECTION: InspectionRecord = {
  id: 'sample-door-hinge-01',
  label: '3D sample',
  imageUrl: '/assets/aistudio/image_bce8431d.png',
  assetPath: '/assets/aistudio/image_bce8431d.png',
  createdAt: '2026-12-26T02:10:00.000Z',
  source: 'preloaded',
  sampleAudioUrls: SAMPLE_AUDIO_URLS,
  result: {
    status: 'fault_found',
    item_ur: 'دروازے کا قبضہ',
    fault_ur: 'قبضے کا اوپری دایاں پیچ ڈھیلا ہو کر باہر نکلا ہوا ہے۔',
    confidence: 'high',
    box_2d: [348, 688, 472, 795],
    photo_request_ur: null,
    safety_ur: 'پیچ کس پھسلنے سے ہاتھ زخمی ہو سکتا ہے، آرام سے اور سیدھا رکھ کر کسیں۔',
    tools_ur: [
      'چار منہ والا پیچ کس',
      'لکڑی کی تیلی اور گلو (اگر پیچ فری گھومے)',
    ],
    steps_ur: [
      {
        text_ur: 'دروازے کو سیدھا پکڑ کر رکھیں تاکہ قبضہ اپنی جگہ پر رہے۔',
        checkable: false,
      },
      {
        text_ur: 'چار منہ والا پیچ کس باہر نکلے ہوئے پیچ پر سیدھا بٹھائیں۔',
        checkable: false,
      },
      {
        text_ur: 'پیچ کو دائیں طرف گھما کر آہستہ آہستہ پورا اندر کس دیں۔',
        checkable: true,
      },
      {
        text_ur: 'اگر پیچ ڈھیلا گھومے تو سوراخ میں تیلی رکھ کر دوبارہ کسیں۔',
        checkable: false,
      },
      {
        text_ur: 'باقی پیچ بھی ہلکے ہاتھ سے چیک کر کے دروازہ چلا کر دیکھیں۔',
        checkable: true,
      },
    ],
  },
};

export interface StatusMeta {
  labelUr: string;
  textClass: string;
  boxStroke: string;
  boxFill: string;
}

export const STATUS_META: Record<InspectionStatus, StatusMeta> = {
  fault_found: {
    labelUr: 'خرابی مل گئی',
    textClass: 'text-red-700',
    boxStroke: '#dc2626',
    boxFill: 'rgba(220, 38, 38, 0.12)',
  },
  need_better_photo: {
    labelUr: 'صاف تصویر درکار ہے',
    textClass: 'text-amber-700',
    boxStroke: '#d97706',
    boxFill: 'rgba(217, 119, 6, 0.12)',
  },
  nothing_wrong: {
    labelUr: 'کوئی خرابی نہیں',
    textClass: 'text-emerald-700',
    boxStroke: '#16a34a',
    boxFill: 'rgba(22, 163, 74, 0.12)',
  },
  call_professional: {
    labelUr: 'کاریگر کو بلائیں',
    textClass: 'text-red-700',
    boxStroke: '#dc2626',
    boxFill: 'rgba(220, 38, 38, 0.12)',
  },
};

export const CONFIDENCE_META: Record<ConfidenceLevel, { labelUr: string }> = {
  high: { labelUr: 'واضح نظر آیا' },
  medium: { labelUr: 'درمیانہ یقین' },
  low: { labelUr: 'کم یقین' },
};

export const STEP_VERDICT_META: Record<
  StepCheckVerdict,
  {
    labelUr: string;
    borderClass: string;
    surfaceClass: string;
    textClass: string;
    boxStroke: string;
    boxFill: string;
  }
> = {
  done: {
    labelUr: 'یہ قدم مکمل ہو گیا',
    borderClass: 'border-emerald-200',
    surfaceClass: 'bg-emerald-50/80',
    textClass: 'text-emerald-800',
    boxStroke: '#16a34a',
    boxFill: 'rgba(22, 163, 74, 0.12)',
  },
  not_done: {
    labelUr: 'ابھی مکمل نہیں ہوا',
    borderClass: 'border-amber-200',
    surfaceClass: 'bg-amber-50/80',
    textClass: 'text-amber-900',
    boxStroke: '#d97706',
    boxFill: 'rgba(217, 119, 6, 0.14)',
  },
  unclear: {
    labelUr: 'تصویر واضح نہیں ہے',
    borderClass: 'border-slate-300',
    surfaceClass: 'bg-slate-100',
    textClass: 'text-slate-800',
    boxStroke: '#475569',
    boxFill: 'rgba(71, 85, 105, 0.12)',
  },
};
