import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, RefreshCw } from 'lucide-react';
import { ConfirmPhotoView } from './components/ConfirmPhotoView';
import { DiagnosisView } from './components/DiagnosisView';
import { FinishView } from './components/FinishView';
import { GuidedRepairView } from './components/GuidedRepairView';
import { HomeScreen } from './components/HomeScreen';
import { ATTACHED_HINGE_INSPECTION } from './data/defaultInspection';
import type {
  FocusPoint,
  InspectionRecord,
  StepCheckAttempt,
  UstaadResult,
} from './types/ustaad';
import { clearAudioCache, prefetchStepAudio } from './utils/audioCache';
import { preparePhotoForUpload } from './utils/imageResize';

type AppView = 'home' | 'confirm' | 'diagnosing' | 'diagnosis' | 'guided' | 'finish';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [activeRecord, setActiveRecord] = useState<InspectionRecord>(ATTACHED_HINGE_INSPECTION);
  const [stepIndex, setStepIndex] = useState(0);
  const [stepChecks, setStepChecks] = useState<Record<number, StepCheckAttempt>>({});
  const [finishAttempt, setFinishAttempt] = useState<StepCheckAttempt | null>(null);

  // Live inspection state (never falls back to saved sample on error)
  const [pendingUpload, setPendingUpload] = useState<{
    dataUrl: string;
    mimeType: string;
    name: string;
    note?: string;
  } | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);

  // Tap-to-correct point state
  const [isCorrecting, setIsCorrecting] = useState(false);
  const [correctionError, setCorrectionError] = useState<string | null>(null);

  const newPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Scroll to top when changing screens (including opening guided repair)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view]);

  const runLiveInspection = async (
    dataUrl: string,
    mimeType: string,
    name: string,
    note?: string
  ) => {
    const cleanNote = note?.trim().slice(0, 200) || undefined;
    setPendingUpload({ dataUrl, mimeType, name, note: cleanNote });
    setInspectError(null);
    setCorrectionError(null);
    setIsInspecting(true);
    setView('diagnosing');

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 45_000);

    try {
      const response = await fetch('/api/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          ...(cleanNote ? { note: cleanNote } : {}),
        }),
        signal: controller.signal,
      });

      const data = (await response.json()) as { result?: UstaadResult; error?: string };
      if (!response.ok || !data.result) {
        throw new Error(data.error || 'تصویر کا معائنہ نہیں ہو سکا، دوبارہ کوشش کریں۔');
      }

      const record: InspectionRecord = {
        id: `inspect-${Date.now()}`,
        label: name || 'تصویر',
        imageUrl: dataUrl,
        createdAt: new Date().toISOString(),
        source: 'live_ai',
        userNote: cleanNote,
        correctionCount: 0,
        result: data.result,
      };

      setActiveRecord(record);
      setStepIndex(0);
      setStepChecks({});
      setFinishAttempt(null);
      setPendingUpload(null);
      setView('diagnosis');

      // Live photos: silently prepare ONLY step 1 in the background
      if (data.result.status !== 'call_professional' && data.result.steps_ur[0]?.text_ur) {
        prefetchStepAudio('tts', data.result.steps_ur[0].text_ur);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setInspectError('جواب آنے میں زیادہ وقت لگ گیا، براہ کرم دوبارہ کوشش کریں۔');
      } else {
        setInspectError(
          err instanceof Error
            ? err.message
            : 'تصویر کا معائنہ نہیں ہو سکا، دوبارہ کوشش کریں۔'
        );
      }
    } finally {
      window.clearTimeout(timer);
      setIsInspecting(false);
    }
  };

  const handleCorrectPoint = async (point: FocusPoint) => {
    if (activeRecord.source === 'preloaded') return;
    const used = activeRecord.correctionCount ?? 0;
    if (used >= 2) return;

    setCorrectionError(null);
    setIsCorrecting(true);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 45_000);

    try {
      const response = await fetch('/api/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: activeRecord.imageUrl,
          ...(activeRecord.userNote ? { note: activeRecord.userNote } : {}),
          focusPoint: { y: point.y, x: point.x },
        }),
        signal: controller.signal,
      });

      const data = (await response.json()) as { result?: UstaadResult; error?: string };
      if (!response.ok || !data.result) {
        throw new Error(data.error || 'اس حصے کا معائنہ نہیں ہو سکا، دوبارہ کوشش کریں۔');
      }

      setActiveRecord((prev) => ({
        ...prev,
        result: data.result!,
        correctionCount: (prev.correctionCount ?? 0) + 1,
      }));
      setStepIndex(0);
      setStepChecks({});
      setFinishAttempt(null);

      // Prepare updated step 1 silently in background
      if (data.result.status !== 'call_professional' && data.result.steps_ur[0]?.text_ur) {
        prefetchStepAudio('tts', data.result.steps_ur[0].text_ur);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setCorrectionError('جواب آنے میں زیادہ وقت لگ گیا، براہ کرم دوبارہ کوشش کریں۔');
      } else {
        setCorrectionError(
          err instanceof Error
            ? err.message
            : 'اس حصے کا معائنہ نہیں ہو سکا، دوبارہ کوشش کریں۔'
        );
      }
    } finally {
      window.clearTimeout(timer);
      setIsCorrecting(false);
    }
  };

  const handleSelectPhoto = async (file: File) => {
    try {
      clearAudioCache();
      const { dataUrl, mimeType } = await preparePhotoForUpload(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '') || 'تصویر';
      setPendingUpload({ dataUrl, mimeType, name: cleanName, note: '' });
      setInspectError(null);
      setCorrectionError(null);
      setView('confirm');
    } catch (err: unknown) {
      setInspectError(err instanceof Error ? err.message : 'یہ تصویر کھل نہیں سکی۔');
      setView('diagnosing');
    }
  };

  const handleOpenSample = () => {
    setInspectError(null);
    setCorrectionError(null);
    setPendingUpload(null);
    setActiveRecord(ATTACHED_HINGE_INSPECTION);
    setStepIndex(0);
    setStepChecks({});
    setFinishAttempt(null);
    setView('diagnosis');
  };

  const handleSaveStepCheck = (index: number, attempt: StepCheckAttempt) => {
    setStepChecks((prev) => ({ ...prev, [index]: attempt }));
  };

  // Finish screen opens ONLY after the last step returns done
  const handleFinishDone = (attempt: StepCheckAttempt) => {
    if (attempt.check.result !== 'done') return;
    setFinishAttempt(attempt);
    setView('finish');
  };

  const triggerNewPhotoPicker = () => {
    newPhotoInputRef.current?.click();
  };

  return (
    <div dir="rtl" lang="ur" className="min-h-screen w-full overflow-x-clip bg-[#0B4F3A] text-[#17211C]">
      {/* Centered 480px mobile workshop column on wide screens */}
      <div className="min-h-screen w-full max-w-[480px] mx-auto flex flex-col">
        <input
          ref={newPhotoInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file && file.type.startsWith('image/')) {
              void handleSelectPhoto(file);
            }
          }}
        />

        {view === 'home' && (
          <HomeScreen
            onSelectPhoto={(file) => void handleSelectPhoto(file)}
            onOpenSample={handleOpenSample}
          />
        )}

        {view === 'confirm' && pendingUpload && (
          <ConfirmPhotoView
            photoDataUrl={pendingUpload.dataUrl}
            initialNote={pendingUpload.note}
            onSubmit={(note) =>
              void runLiveInspection(
                pendingUpload.dataUrl,
                pendingUpload.mimeType,
                pendingUpload.name,
                note
              )
            }
            onCancel={() => {
              setPendingUpload(null);
              setView('home');
            }}
          />
        )}

        {view === 'diagnosing' && (
          <main className="min-h-screen w-full bg-[#17211C] text-[#FBF5E6] px-4 py-8 flex flex-col items-center justify-center gap-6 overflow-x-clip">
            <h1
              className="font-display text-[#F6B81A] sign-title-shadow-sm leading-[1.3] pt-1 pb-2"
              style={{ fontSize: 'clamp(44px, 14vw, 58px)' }}
            >
              استاد
            </h1>

            {pendingUpload && (
              <div className="relative w-full border-[5px] border-[#F6B81A] rounded-[18px] overflow-hidden bg-[#17211C]">
                <img
                  src={pendingUpload.dataUrl}
                  alt="زیرِ معائنہ تصویر"
                  className="w-full max-h-[340px] object-cover block opacity-85"
                />
                {isInspecting && (
                  <div
                    aria-hidden="true"
                    className="absolute -inset-[40%] loading-torch pointer-events-none"
                  />
                )}
              </div>
            )}

            {isInspecting ? (
              <div className="text-center space-y-2 pt-1" role="status" aria-live="polite">
                <p
                  className="font-display text-[#F6B81A] leading-[1.4] pt-1 pb-1"
                  style={{ fontSize: 'clamp(30px, 9vw, 38px)' }}
                >
                  استاد دیکھ رہا ہے
                </p>
                <p className="font-urdu text-[18px] font-bold text-[#FBF5E6] leading-[1.7]">
                  چند سیکنڈ لگیں گے
                </p>
              </div>
            ) : (
              <div
                role="alert"
                className="w-full bg-[#FBF5E6] text-[#17211C] sign-card p-5 space-y-4"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="w-7 h-7 text-[#C8321F] shrink-0 mt-1"
                    strokeWidth={2.75}
                    aria-hidden="true"
                  />
                  <div className="space-y-1 min-w-0 text-right flex-1">
                    <p className="font-display text-[26px] text-[#C8321F] leading-[1.4] pt-0.5 pb-1">
                      تصویر چیک نہیں ہو سکی
                    </p>
                    <p className="font-urdu text-[16px] font-bold text-[#17211C] leading-[1.8]">
                      {inspectError || 'کوئی مسئلہ آ گیا، براہ کرم دوبارہ کوشش کریں۔'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-3 pt-1">
                  {pendingUpload && (
                    <button
                      type="button"
                      onClick={() =>
                        void runLiveInspection(
                          pendingUpload.dataUrl,
                          pendingUpload.mimeType,
                          pendingUpload.name,
                          pendingUpload.note
                        )
                      }
                      className="sign-btn w-full min-h-[54px] px-4 py-2 bg-[#F6B81A] text-[#17211C] font-urdu text-[18px] font-bold inline-flex items-center justify-center gap-2"
                    >
                      <RefreshCw className="w-5 h-5 shrink-0" strokeWidth={2.75} aria-hidden="true" />
                      <span>دوبارہ کوشش کریں</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={triggerNewPhotoPicker}
                    className="sign-btn w-full min-h-[54px] px-4 py-2 bg-[#0B4F3A] text-[#FBF5E6] font-urdu text-[18px] font-bold inline-flex items-center justify-center gap-2"
                  >
                    <Camera className="w-5 h-5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                    <span>نئی تصویر</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setInspectError(null);
                      setView('home');
                    }}
                    className="min-h-[48px] px-4 font-urdu text-[16px] font-bold text-[#17211C] underline underline-offset-4"
                  >
                    پیچھے جائیں
                  </button>
                </div>
              </div>
            )}
          </main>
        )}

        {view === 'diagnosis' && (
          <DiagnosisView
            record={activeRecord}
            onBackHome={() => setView('home')}
            onStartGuidedRepair={() => {
              setStepIndex(0);
              setView('guided');
            }}
            onUploadNewPhoto={triggerNewPhotoPicker}
            onCorrectPoint={(pt) => void handleCorrectPoint(pt)}
            isCorrecting={isCorrecting}
            correctionError={correctionError}
          />
        )}

        {view === 'guided' && (
          <GuidedRepairView
            record={activeRecord}
            stepIndex={stepIndex}
            onStepChange={setStepIndex}
            onBackToDiagnosis={() => setView('diagnosis')}
            onBackHome={() => setView('home')}
            onFinishDone={handleFinishDone}
            stepChecks={stepChecks}
            onSaveStepCheck={handleSaveStepCheck}
          />
        )}

        {view === 'finish' && finishAttempt && (
          <FinishView
            itemUr={activeRecord.result.item_ur}
            beforeImageUrl={activeRecord.imageUrl}
            afterImageUrl={finishAttempt.photoDataUrl}
            whatChangedUr={finishAttempt.check.what_changed_ur}
            isDemo={finishAttempt.isDemo}
            onBackHome={() => setView('home')}
            onReviewSummary={() => setView('diagnosis')}
          />
        )}
      </div>
    </div>
  );
}
