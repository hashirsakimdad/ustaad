import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Square,
  Volume2,
} from 'lucide-react';
import {
  SAMPLE_AFTER_PHOTO_URL,
  SAMPLE_DEMO_DONE_CHECK,
  STEP_VERDICT_META,
} from '../data/defaultInspection';
import type { InspectionRecord, StepCheckAttempt, StepCheckResult } from '../types/ustaad';
import {
  getCachedAudioUrl,
  loadStepAudio,
  prefetchStepAudio,
} from '../utils/audioCache';
import { preparePhotoForUpload } from '../utils/imageResize';
import { AnnotatedPhoto } from './AnnotatedPhoto';
import { DeveloperJsonToggle } from './DeveloperJsonToggle';

interface GuidedRepairViewProps {
  record: InspectionRecord;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onBackToDiagnosis: () => void;
  onBackHome: () => void;
  onFinishDone: (attempt: StepCheckAttempt) => void;
  stepChecks: Record<number, StepCheckAttempt>;
  onSaveStepCheck: (stepIndex: number, attempt: StepCheckAttempt) => void;
}

const URDU_WORDS = [
  'صفر',
  'ایک',
  'دو',
  'تین',
  'چار',
  'پانچ',
  'چھ',
  'سات',
  'آٹھ',
  'نو',
  'دس',
];

const URDU_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

function toUrduNumeral(num: number): string {
  return String(num)
    .split('')
    .map((ch) => URDU_DIGITS[Number(ch)] ?? ch)
    .join('');
}

function toUrduWord(num: number): string {
  return URDU_WORDS[num] ?? toUrduNumeral(num);
}

export function GuidedRepairView({
  record,
  stepIndex,
  onStepChange,
  onBackToDiagnosis,
  onBackHome,
  onFinishDone,
  stepChecks,
  onSaveStepCheck,
}: GuidedRepairViewProps) {
  const steps = record.result.steps_ur;
  const totalSteps = steps.length;
  const currentStep = steps[stepIndex];
  const currentStepText = currentStep?.text_ur ?? '';
  const isCheckable = Boolean(currentStep?.checkable);
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex >= totalSteps - 1;
  const isSampleRecord = record.source === 'preloaded';
  const currentCheck = stepChecks[stepIndex] ?? null;

  // Stored offline audio only exists on the built-in 3D sample
  const preloadedAudioUrl = isSampleRecord ? record.sampleAudioUrls?.[stepIndex] ?? null : null;
  // Saved demo check only shows for 3D sample once SAMPLE_AFTER_PHOTO_URL is configured
  const canShowDemoCheck = isSampleRecord && isCheckable && Boolean(SAMPLE_AFTER_PHOTO_URL);

  // Audio playback state (backed by shared in-memory Blob URL cache & shared in-flight requests)
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const stepTokenRef = useRef(0);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const currentAudioTarget = isSampleRecord
    ? preloadedAudioUrl
      ? { kind: 'sample' as const, value: preloadedAudioUrl }
      : null
    : currentStepText.trim()
      ? { kind: 'tts' as const, value: currentStepText.trim() }
      : null;

  const nextStepText = steps[stepIndex + 1]?.text_ur?.trim() ?? '';
  const nextSampleUrl = isSampleRecord ? record.sampleAudioUrls?.[stepIndex + 1] ?? null : null;
  const nextAudioTarget = isSampleRecord
    ? nextSampleUrl
      ? { kind: 'sample' as const, value: nextSampleUrl }
      : null
    : nextStepText
      ? { kind: 'tts' as const, value: nextStepText }
      : null;

  // Check my work state
  const checkFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [lastPendingPhoto, setLastPendingPhoto] = useState<{
    dataUrl: string;
    mimeType: string;
  } | null>(null);

  // Auto-advance timer ONLY when result === 'done'
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const [autoAdvancing, setAutoAdvancing] = useState(false);

  const stopAudio = () => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.currentTime = 0;
      audioElementRef.current = null;
    }
    setAudioPlaying(false);
  };

  const cancelAutoAdvance = () => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    setAutoAdvancing(false);
  };

  useEffect(() => {
    stepTokenRef.current += 1;
    stopAudio();
    cancelAutoAdvance();
    setAudioLoading(false);
    setAudioError(null);
    setCheckError(null);
    setLastPendingPhoto(null);
    window.scrollTo({ top: 0, behavior: 'auto' });

    // Ensure ONLY the current step and the next step are ready or loading
    if (currentAudioTarget) {
      prefetchStepAudio(currentAudioTarget.kind, currentAudioTarget.value);
    }
    if (nextAudioTarget) {
      prefetchStepAudio(nextAudioTarget.kind, nextAudioTarget.value);
    }
  }, [stepIndex, currentAudioTarget?.kind, currentAudioTarget?.value, nextAudioTarget?.kind, nextAudioTarget?.value]);

  useEffect(() => {
    return () => {
      stepTokenRef.current += 1;
      stopAudio();
      cancelAutoAdvance();
    };
  }, []);

  const playAudioUrl = async (audioUrl: string, token: number) => {
    if (token !== stepTokenRef.current) return;
    stopAudio();
    const audio = new Audio(audioUrl);
    audio.preload = 'auto';
    audioElementRef.current = audio;
    audio.onended = () => {
      if (audioElementRef.current === audio) {
        setAudioPlaying(false);
        audioElementRef.current = null;
      }
    };
    audio.onerror = () => {
      if (audioElementRef.current === audio) {
        setAudioPlaying(false);
        audioElementRef.current = null;
        setAudioError('آواز چل نہیں سکی۔ آپ اوپر لکھا ہوا قدم پڑھ سکتے ہیں۔');
      }
    };
    setAudioPlaying(true);
    try {
      await audio.play();
    } catch {
      if (audioElementRef.current === audio) {
        setAudioPlaying(false);
        audioElementRef.current = null;
        setAudioError('آواز شروع نہیں ہو سکی، براہ کرم دوبارہ دبائیں۔');
      }
    }
  };

  const handleTogglePlay = async () => {
    if (audioPlaying) {
      stopAudio();
      return;
    }

    if (!currentAudioTarget) return;
    setAudioError(null);
    const token = stepTokenRef.current;

    // 1. Instant playback if Blob URL is already cached in memory
    const cachedBlobUrl = getCachedAudioUrl(currentAudioTarget.kind, currentAudioTarget.value);
    if (cachedBlobUrl) {
      await playAudioUrl(cachedBlobUrl, token);
      return;
    }

    // 2. Immediately show loading state while waiting for the shared request (never duplicates)
    setAudioLoading(true);
    try {
      const blobUrl = await loadStepAudio(currentAudioTarget.kind, currentAudioTarget.value);
      if (token !== stepTokenRef.current) return;
      setAudioLoading(false);
      await playAudioUrl(blobUrl, token);
    } catch (err: unknown) {
      if (token !== stepTokenRef.current) return;
      setAudioLoading(false);
      setAudioError(
        err instanceof Error
          ? err.message
          : 'آواز ابھی دستیاب نہیں ہے، اوپر لکھا ہوا قدم پڑھ لیں۔'
      );
    }
  };

  const triggerDoneFlow = (attempt: StepCheckAttempt) => {
    setAutoAdvancing(true);
    autoAdvanceTimerRef.current = window.setTimeout(() => {
      setAutoAdvancing(false);
      autoAdvanceTimerRef.current = null;
      if (isLastStep) {
        onFinishDone(attempt);
      } else {
        onStepChange(stepIndex + 1);
      }
    }, 1800);
  };

  const handleUseDemoCheck = () => {
    if (!canShowDemoCheck || !SAMPLE_AFTER_PHOTO_URL) return;
    cancelAutoAdvance();
    setCheckError(null);
    const attempt: StepCheckAttempt = {
      stepIndex,
      photoDataUrl: SAMPLE_AFTER_PHOTO_URL,
      checkedAt: new Date().toISOString(),
      isDemo: true,
      check: SAMPLE_DEMO_DONE_CHECK,
    };
    onSaveStepCheck(stepIndex, attempt);
    triggerDoneFlow(attempt);
  };

  const runCheckApi = async (dataUrl: string, mimeType: string) => {
    cancelAutoAdvance();
    setCheckError(null);
    setIsChecking(true);
    setLastPendingPhoto({ dataUrl, mimeType });

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 45_000);

    try {
      const payload = {
        ...(record.assetPath
          ? { originalAssetPath: record.assetPath }
          : { originalImageBase64: record.imageUrl }),
        newImageBase64: dataUrl,
        newMimeType: mimeType,
        stepText: currentStepText,
        itemName: record.result.item_ur,
      };

      const response = await fetch('/api/check-step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const data = (await response.json()) as { check?: StepCheckResult; error?: string };
      if (!response.ok || !data.check) {
        throw new Error(data.error || 'تصویر چیک نہیں ہو سکی، دوبارہ کوشش کریں۔');
      }

      const attempt: StepCheckAttempt = {
        stepIndex,
        photoDataUrl: dataUrl,
        checkedAt: new Date().toISOString(),
        isDemo: false,
        check: data.check,
      };
      onSaveStepCheck(stepIndex, attempt);
      setLastPendingPhoto(null);

      // STRICT RULE: Only move forward / show finish screen automatically when result === 'done'
      if (data.check.result === 'done') {
        triggerDoneFlow(attempt);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setCheckError('جواب آنے میں زیادہ وقت لگ گیا، براہ کرم دوبارہ کوشش کریں۔');
      } else {
        setCheckError(
          err instanceof Error
            ? err.message
            : 'تصویر چیک نہیں ہو سکی، دوبارہ کوشش کریں۔'
        );
      }
    } finally {
      window.clearTimeout(timer);
      setIsChecking(false);
    }
  };

  const handleCheckFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;

    try {
      const { dataUrl, mimeType } = await preparePhotoForUpload(file);
      await runCheckApi(dataUrl, mimeType);
    } catch (err: unknown) {
      setCheckError(err instanceof Error ? err.message : 'یہ تصویر کھل نہیں سکی۔');
    }
  };

  // STRICT RULE: Finish screen appears ONLY after a done result, NEVER after pressing Next.
  const handleNext = () => {
    cancelAutoAdvance();
    if (isLastStep) {
      onBackToDiagnosis();
    } else {
      onStepChange(stepIndex + 1);
    }
  };

  const handleBack = () => {
    cancelAutoAdvance();
    if (isFirstStep) {
      onBackToDiagnosis();
    } else {
      onStepChange(stepIndex - 1);
    }
  };

  const verdictMeta = currentCheck ? STEP_VERDICT_META[currentCheck.check.result] : null;

  return (
    <div dir="rtl" lang="ur" className="min-h-screen w-full bg-[#FBF5E6] flex flex-col overflow-x-clip">
      {/* Compact green header (<=190px): text + progress bars on right, big numeral on left */}
      <header className="w-full bg-[#0B4F3A] border-b-[5px] border-[#F6B81A] px-4 py-2.5 max-h-[190px] overflow-hidden">
        <div className="flex items-center justify-between gap-3">
          {/* Right side: step label, count, home/sample link, and progress bars */}
          <div className="flex-1 min-w-0 flex flex-col justify-center gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="font-display text-[26px] text-[#F6B81A] leading-[1.25]">
                  مرحلہ
                </span>
                <span className="font-urdu text-[16px] font-bold text-[#FBF5E6] leading-[1.4] truncate">
                  {toUrduWord(stepIndex + 1)} از {toUrduWord(totalSteps)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  cancelAutoAdvance();
                  onBackHome();
                }}
                className="min-h-[48px] px-1.5 font-urdu text-[15px] font-bold text-[#FBF5E6] underline underline-offset-4 shrink-0 inline-flex items-center"
              >
                {isSampleRecord ? (
                  <span dir="ltr" className="inline-block">3D sample</span>
                ) : (
                  'استاد'
                )}
              </button>
            </div>

            {/* Painted yellow progress bars */}
            <div
              className="flex items-center gap-1.5"
              aria-label={`مرحلہ ${stepIndex + 1} از ${totalSteps}`}
            >
              {steps.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-[12px] flex-1 rounded-[4px] border-[3px] border-[#17211C] ${
                    idx <= stepIndex ? 'bg-[#F6B81A]' : 'bg-[#FBF5E6]/25'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Left side: large Urdu numeral (120px–140px), never cut off */}
          <span
            aria-hidden="true"
            className="font-display text-[#F6B81A] sign-title-shadow select-none shrink-0 leading-[1.0] pt-1 pb-2.5 pl-2.5 pr-1"
            style={{ fontSize: 'clamp(120px, 32vw, 140px)' }}
          >
            {toUrduNumeral(stepIndex + 1)}
          </span>
        </div>
      </header>

      {/* Paper body */}
      <main className="flex-1 w-full px-4 py-4 flex flex-col gap-4">
        <p className="font-urdu text-[28px] sm:text-[30px] font-bold text-[#17211C] leading-[1.72] text-right">
          {currentStepText}
        </p>

        {/* Safety reminder on first step */}
        {isFirstStep && record.result.safety_ur && (
          <div className="sign-panel bg-[#F6B81A] text-[#17211C] p-4 flex items-start gap-3">
            <AlertTriangle
              className="w-7 h-7 text-[#C8321F] shrink-0 mt-1"
              strokeWidth={2.75}
              aria-hidden="true"
            />
            <p className="font-urdu text-[16px] font-bold leading-[1.8] text-right flex-1">
              {record.result.safety_ur}
            </p>
          </div>
        )}

        {/* Outlined voice button (hidden on 3D sample steps only if no stored audio exists) */}
        {(!isSampleRecord || Boolean(preloadedAudioUrl)) && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => void handleTogglePlay()}
              disabled={audioLoading}
              className={`sign-btn w-full min-h-[58px] px-5 py-2.5 font-urdu text-[18px] font-bold inline-flex items-center justify-center gap-2.5 disabled:opacity-90 ${
                audioPlaying
                  ? 'bg-[#17211C] text-[#F6B81A]'
                  : audioLoading
                    ? 'bg-[#F6B81A] text-[#17211C]'
                    : 'bg-[#FBF5E6] text-[#17211C]'
              }`}
            >
              {audioLoading ? (
                <span className="inline-flex items-center gap-[3px] h-5 shrink-0" aria-hidden="true">
                  <span className="sound-wave-bar" style={{ animationDelay: '0ms' }} />
                  <span className="sound-wave-bar" style={{ animationDelay: '150ms' }} />
                  <span className="sound-wave-bar" style={{ animationDelay: '300ms' }} />
                </span>
              ) : audioPlaying ? (
                <Square className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-5 h-5 shrink-0" strokeWidth={2.75} aria-hidden="true" />
              )}
              <span>
                {audioLoading
                  ? 'آواز تیار ہو رہی ہے'
                  : audioPlaying
                    ? 'روکیں'
                    : 'استاد کی آواز سنیں'}
              </span>
            </button>

            {audioError && (
              <div
                role="alert"
                className="sign-panel bg-[#F6B81A] text-[#17211C] p-3.5 flex items-center justify-between gap-3"
              >
                <span className="font-urdu text-[16px] font-bold flex-1 min-w-0 leading-[1.7]">
                  {audioError}
                </span>
                <button
                  type="button"
                  onClick={() => void handleTogglePlay()}
                  className="sign-btn-sm min-h-[48px] px-3 bg-[#FBF5E6] text-[#17211C] font-urdu text-[16px] font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>دوبارہ</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Hidden file input for Check my work */}
        <input
          ref={checkFileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handleCheckFileChange(e)}
          className="hidden"
        />

        {/* Primary Yellow Action Button: 'کام چیک کروائیں' on checkable steps, 'اگلا قدم' on others */}
        {isCheckable ? (
          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={() => checkFileInputRef.current?.click()}
              disabled={isChecking}
              className="sign-btn w-full min-h-[68px] px-5 py-3 bg-[#F6B81A] text-[#17211C] font-display text-[32px] leading-[1.3] inline-flex items-center justify-center gap-2.5 disabled:opacity-70"
            >
              {isChecking ? (
                <Loader2 className="w-6 h-6 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <Camera className="w-7 h-7 shrink-0" strokeWidth={2.75} aria-hidden="true" />
              )}
              <span>{isChecking ? 'چیک ہو رہا ہے...' : 'کام چیک کروائیں'}</span>
            </button>

            {/* Saved demo check ONLY for 3D sample AND when SAMPLE_AFTER_PHOTO_URL is configured */}
            {canShowDemoCheck && !isChecking && (
              <button
                type="button"
                onClick={handleUseDemoCheck}
                className="sign-btn-sm w-full min-h-[50px] px-4 py-2 bg-[#FBF5E6] text-[#17211C] font-urdu text-[16px] font-bold"
              >
                <span dir="ltr" className="inline-block">3D sample</span> — محفوظ شدہ ڈیمو نتیجہ دیکھیں
              </button>
            )}
          </div>
        ) : (
          <div className="pt-1">
            <button
              type="button"
              onClick={handleNext}
              className="sign-btn w-full min-h-[68px] px-5 py-3 bg-[#F6B81A] text-[#17211C] font-display text-[32px] leading-[1.3]"
            >
              اگلا قدم
            </button>
          </div>
        )}

        {/* Real error state for live check (never substitutes sample result) */}
        {isCheckable && checkError && (
          <div role="alert" className="sign-card bg-[#C8321F] text-white p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-6 h-6 text-[#F6B81A] shrink-0 mt-1" strokeWidth={2.75} aria-hidden="true" />
              <p className="font-urdu text-[16px] font-bold leading-[1.8] flex-1">
                {checkError}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {lastPendingPhoto && (
                <button
                  type="button"
                  onClick={() =>
                    void runCheckApi(lastPendingPhoto.dataUrl, lastPendingPhoto.mimeType)
                  }
                  className="sign-btn-sm min-h-[48px] px-4 bg-[#F6B81A] text-[#17211C] font-urdu text-[16px] font-bold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>دوبارہ چیک کریں</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => checkFileInputRef.current?.click()}
                className="sign-btn-sm min-h-[48px] px-4 bg-[#FBF5E6] text-[#17211C] font-urdu text-[16px] font-bold inline-flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>نئی تصویر</span>
              </button>
            </div>
          </div>
        )}

        {/* Step Check Result Panel */}
        {isCheckable && currentCheck && verdictMeta && !isChecking && (
          <div
            className={`sign-card p-4 space-y-3 ${
              currentCheck.check.result === 'done'
                ? 'bg-[#0B4F3A] text-[#FBF5E6]'
                : currentCheck.check.result === 'not_done'
                  ? 'bg-[#F6B81A] text-[#17211C]'
                  : 'bg-[#FBF5E6] text-[#17211C]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-2 font-display text-[26px] leading-[1.35]">
                {currentCheck.check.result === 'done' ? (
                  <CheckCircle2 className="w-6 h-6 text-[#F6B81A] shrink-0" strokeWidth={2.75} aria-hidden="true" />
                ) : (
                  <AlertTriangle
                    className={`w-6 h-6 shrink-0 ${
                      currentCheck.check.result === 'not_done' ? 'text-[#C8321F]' : 'text-[#17211C]'
                    }`}
                    strokeWidth={2.75}
                    aria-hidden="true"
                  />
                )}
                <span>{verdictMeta.labelUr}</span>
              </span>

              {currentCheck.isDemo && (
                <span className="font-urdu text-[16px] font-bold">
                  محفوظ شدہ ڈیمو نتیجہ
                </span>
              )}
            </div>

            <p className="font-urdu text-[18px] font-bold leading-[1.8]">
              {currentCheck.check.what_changed_ur}
            </p>

            {currentCheck.check.correction_ur && (
              <p className="font-urdu text-[17px] font-bold leading-[1.8]">
                {currentCheck.check.correction_ur}
              </p>
            )}

            {currentCheck.check.photo_request_ur && (
              <p className="font-urdu text-[17px] font-bold leading-[1.8]">
                {currentCheck.check.photo_request_ur}
              </p>
            )}

            {autoAdvancing && currentCheck.check.result === 'done' && (
              <div className="flex items-center justify-between gap-3 pt-2 border-t-2 border-[#FBF5E6]/35">
                <span className="font-urdu text-[16px] font-bold">
                  {isLastStep ? 'آخری نتیجہ کھل رہا ہے...' : 'اگلا قدم کھل رہا ہے...'}
                </span>
                <button
                  type="button"
                  onClick={cancelAutoAdvance}
                  className="sign-btn-sm min-h-[48px] px-3.5 bg-[#FBF5E6] text-[#17211C] font-urdu text-[16px] font-bold shrink-0"
                >
                  یہیں رکیں
                </button>
              </div>
            )}

            {isLastStep && currentCheck.check.result === 'done' && !autoAdvancing && (
              <button
                type="button"
                onClick={() => onFinishDone(currentCheck)}
                className="sign-btn w-full min-h-[56px] px-4 bg-[#F6B81A] text-[#17211C] font-display text-[28px] leading-[1.3]"
              >
                نتیجہ دیکھیں
              </button>
            )}

            <AnnotatedPhoto
              imageUrl={currentCheck.photoDataUrl}
              alt="آپ کی نئی تصویر"
              box={currentCheck.check.box_2d}
              labelUr={
                currentCheck.check.correction_ur ||
                currentCheck.check.photo_request_ur ||
                currentCheck.check.what_changed_ur
              }
              maxHeightClass="max-h-[300px]"
            />
          </div>
        )}

        {/* Plain Next / Summary link on checkable steps + Back plain link */}
        <div className="mt-auto pt-3 border-t-[3px] border-[#17211C]/20 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleBack}
            className="min-h-[48px] px-2 font-urdu text-[17px] font-bold text-[#17211C] underline underline-offset-4"
          >
            پیچھے جائیں
          </button>

          {isCheckable && (
            <button
              type="button"
              onClick={handleNext}
              className="min-h-[48px] px-2 font-urdu text-[17px] font-bold text-[#0B4F3A] underline underline-offset-4"
            >
              {isLastStep ? 'خلاصہ دیکھیں' : 'اگلا قدم'}
            </button>
          )}
        </div>

        {/* Collapsible Developer JSON view */}
        {currentCheck && (
          <DeveloperJsonToggle
            title="Step Check JSON"
            data={currentCheck.check}
            filename={`ustaad-step-${stepIndex + 1}-check.json`}
          />
        )}
      </main>
    </div>
  );
}
