import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  PhoneCall,
  Share2,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FocusPoint, InspectionRecord } from '../types/ustaad';
import { shareToMechanic } from '../utils/shareToMechanic';
import { AnnotatedPhoto } from './AnnotatedPhoto';
import { DeveloperJsonToggle } from './DeveloperJsonToggle';

interface DiagnosisViewProps {
  record: InspectionRecord;
  onBackHome: () => void;
  onStartGuidedRepair: () => void;
  onUploadNewPhoto: () => void;
  onCorrectPoint?: (point: FocusPoint) => void;
  isCorrecting?: boolean;
  correctionError?: string | null;
}

const MAX_CORRECTIONS = 2;

function getFaultFontSize(text: string): string {
  const len = text.trim().length;
  if (len <= 24) return 'clamp(30px, 9.2vw, 38px)';
  if (len <= 42) return 'clamp(26px, 8vw, 34px)';
  return 'clamp(22px, 6.8vw, 28px)';
}

export function DiagnosisView({
  record,
  onBackHome,
  onStartGuidedRepair,
  onUploadNewPhoto,
  onCorrectPoint,
  isCorrecting = false,
  correctionError = null,
}: DiagnosisViewProps) {
  const [checkedTools, setCheckedTools] = useState<Record<number, boolean>>({});
  const [showMark, setShowMark] = useState(true);
  const [zoomed, setZoomed] = useState(false);

  // Tap-to-correct point state (hidden on 3D sample, max 2 times per photo)
  const [pickMode, setPickMode] = useState(false);
  const [pickedPoint, setPickedPoint] = useState<FocusPoint | null>(null);

  // Share to mechanic state
  const [sharing, setSharing] = useState(false);
  const [shareFallbackUrl, setShareFallbackUrl] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);

  const { result } = record;
  const isSample = record.source === 'preloaded';
  const correctionsUsed = record.correctionCount ?? 0;
  const canCorrectPoint = !isSample && Boolean(onCorrectPoint) && correctionsUsed < MAX_CORRECTIONS;
  const canStartRepair = result.steps_ur.length > 0 && result.status !== 'call_professional';

  const handlePickPoint = (point: FocusPoint) => {
    setPickedPoint(point);
    setPickMode(false);
    onCorrectPoint?.(point);
  };

  const handleShareMechanic = async () => {
    setShareError(null);
    setShareFallbackUrl(null);
    setSharing(true);
    try {
      const outcome = await shareToMechanic(record);
      if (outcome.mode === 'downloaded') {
        setShareFallbackUrl(outcome.waUrl);
      }
    } catch {
      setShareError('تصویر تیار نہیں ہو سکی، براہ کرم دوبارہ کوشش کریں۔');
    } finally {
      setSharing(false);
    }
  };

  const renderShareButton = () => (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void handleShareMechanic()}
        disabled={sharing}
        className="sign-btn w-full min-h-[56px] px-4 py-2.5 bg-[#FBF5E6] text-[#17211C] font-urdu text-[18px] font-bold inline-flex items-center justify-center gap-2 disabled:opacity-70"
      >
        {sharing ? (
          <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          <Share2 className="w-5 h-5 shrink-0" strokeWidth={2.75} aria-hidden="true" />
        )}
        <span>{sharing ? 'تصویر بن رہی ہے...' : 'مستری کو بھیجیں'}</span>
      </button>

      {shareFallbackUrl && (
        <p className="font-urdu text-[15px] font-bold text-[#0B4F3A] text-center leading-[1.7]">
          تصویر ڈاؤن لوڈ ہو گئی۔{' '}
          <a
            href={shareFallbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4 text-[#17211C]"
          >
            واٹس ایپ میں کھولیں
          </a>
        </p>
      )}

      {shareError && (
        <p role="alert" className="font-urdu text-[15px] font-bold text-[#C8321F] text-center">
          {shareError}
        </p>
      )}
    </div>
  );

  return (
    <div dir="rtl" lang="ur" className="min-h-screen w-full bg-[#FBF5E6] flex flex-col overflow-x-clip">
      {/* Green top bar with 5px yellow bottom border */}
      <header className="sticky top-0 z-30 bg-[#0B4F3A] border-b-[5px] border-[#F6B81A]">
        <div className="px-4 min-h-[64px] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="font-display text-[34px] text-[#F6B81A] sign-title-shadow-sm leading-[1.2] pt-0.5 pb-1 min-h-[48px] inline-flex items-center shrink-0"
          >
            استاد
          </button>

          <button
            type="button"
            onClick={onUploadNewPhoto}
            className="sign-btn-sm min-h-[48px] px-4 bg-[#FBF5E6] text-[#17211C] font-urdu text-[16px] font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <Camera className="w-4 h-4 shrink-0" strokeWidth={2.75} aria-hidden="true" />
            <span>نئی تصویر</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full flex flex-col pb-10">
        {/* Tap-to-pick banner */}
        {pickMode && (
          <div className="bg-[#F6B81A] border-b-[4px] border-[#17211C] px-4 py-2.5 flex items-center justify-between gap-3">
            <p className="font-urdu text-[16px] font-bold text-[#17211C] leading-[1.5]">
              تصویر میں صحیح جگہ پر ٹیپ کریں
            </p>
            <button
              type="button"
              onClick={() => setPickMode(false)}
              className="min-h-[48px] px-2 font-urdu text-[15px] font-bold text-[#17211C] underline underline-offset-4 shrink-0"
            >
              منسوخ
            </button>
          </div>
        )}

        {/* Full-width photo with hand-drawn yellow/ink circle */}
        <AnnotatedPhoto
          imageUrl={record.imageUrl}
          alt={result.item_ur}
          box={result.box_2d}
          labelUr={result.fault_ur || result.item_ur}
          showBox={showMark}
          zoomed={zoomed}
          fullBleed
          pickMode={pickMode}
          pickedPoint={isCorrecting ? pickedPoint : null}
          onPickPoint={handlePickPoint}
        />

        {/* Re-checking indicator */}
        {isCorrecting && (
          <div
            role="status"
            className="bg-[#17211C] text-[#F6B81A] px-4 py-3 flex items-center justify-center gap-2 border-b-[4px] border-[#17211C]"
          >
            <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
            <span className="font-urdu text-[16px] font-bold">
              استاد اس حصے کو دوبارہ دیکھ رہا ہے...
            </span>
          </div>
        )}

        {/* Diagnosis content on paper background */}
        <div className="px-4 pt-5 space-y-5">
          {correctionError && (
            <div role="alert" className="sign-panel bg-[#C8321F] text-white p-3.5 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#F6B81A] shrink-0 mt-1" aria-hidden="true" />
              <p className="font-urdu text-[15px] font-bold leading-[1.7] flex-1">
                {correctionError}
              </p>
            </div>
          )}

          {/* Status: fault_found */}
          {result.status === 'fault_found' && (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-3 flex-wrap">
                <p className="font-display text-[24px] text-[#C8321F] leading-[1.35] pt-0.5">
                  خرابی مل گئی
                </p>
                {isSample && (
                  <span dir="ltr" className="font-urdu text-[16px] font-bold text-[#17211C]">
                    3D sample
                  </span>
                )}
              </div>

              <h1
                className="font-display text-[#17211C] leading-[1.38] pt-1 pb-2 text-right text-balance"
                style={{ fontSize: getFaultFontSize(result.fault_ur || result.item_ur) }}
              >
                {result.fault_ur || result.item_ur}
              </h1>

              {result.fault_ur && (
                <p className="font-urdu text-[17px] font-bold text-[#0B4F3A] -mt-2 leading-[1.6]">
                  {result.item_ur}
                </p>
              )}

              {/* Safety warning in yellow box with ink outline and red triangle */}
              {result.safety_ur && (
                <div className="sign-panel bg-[#F6B81A] text-[#17211C] p-4 flex items-start gap-3">
                  <AlertTriangle
                    className="w-7 h-7 text-[#C8321F] shrink-0 mt-1"
                    strokeWidth={2.75}
                    aria-hidden="true"
                  />
                  <p className="font-urdu text-[16px] font-bold leading-[1.8] text-right flex-1">
                    {result.safety_ur}
                  </p>
                </div>
              )}

              {/* Primary Green CTA */}
              {canStartRepair && (
                <button
                  type="button"
                  onClick={onStartGuidedRepair}
                  className="sign-btn w-full min-h-[64px] px-5 py-3 bg-[#0B4F3A] text-[#FBF5E6] font-display text-[30px] leading-[1.3] inline-flex items-center justify-center gap-2.5"
                >
                  <Wrench className="w-6 h-6 text-[#F6B81A] shrink-0" strokeWidth={2.5} aria-hidden="true" />
                  <span>مرمت شروع کریں</span>
                </button>
              )}

              {/* Share to mechanic */}
              {renderShareButton()}

              {/* Small link: 'یہ حصہ نہیں؟' (live photos only, max 2 times per photo) */}
              {canCorrectPoint && !isCorrecting && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setZoomed(false);
                      setPickedPoint(null);
                      setPickMode(true);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="min-h-[48px] px-3 font-urdu text-[16px] font-bold text-[#17211C] underline underline-offset-4"
                  >
                    یہ حصہ نہیں؟
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Status: call_professional (must stand out most — red panel, white text) */}
          {result.status === 'call_professional' && (
            <div className="space-y-4">
              <div className="sign-card bg-[#C8321F] text-white p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <PhoneCall className="w-8 h-8 text-white shrink-0" strokeWidth={2.75} aria-hidden="true" />
                  <h1 className="font-display text-[32px] leading-[1.35] pt-0.5 pb-1">
                    کاریگر کو بلائیں
                  </h1>
                </div>

                <p className="font-urdu text-[18px] font-bold leading-[1.7]">
                  {result.item_ur}
                </p>

                {result.fault_ur && (
                  <p className="font-urdu text-[18px] font-bold leading-[1.8] text-balance">
                    {result.fault_ur}
                  </p>
                )}

                {result.safety_ur && (
                  <div className="border-t-2 border-white/40 pt-3 flex items-start gap-2.5">
                    <AlertTriangle className="w-6 h-6 text-[#F6B81A] shrink-0 mt-1" strokeWidth={2.75} aria-hidden="true" />
                    <p className="font-urdu text-[16px] font-bold leading-[1.8] flex-1">
                      {result.safety_ur}
                    </p>
                  </div>
                )}

                <p className="font-urdu text-[16px] font-medium leading-[1.8]">
                  یہ کام خود کرنا خطرناک ہو سکتا ہے، براہ کرم مستند کاریگر یا مکینک کو بلائیں۔
                </p>
              </div>

              {/* Share to mechanic button on call_professional screen */}
              {renderShareButton()}

              <button
                type="button"
                onClick={onUploadNewPhoto}
                className="sign-btn w-full min-h-[60px] px-5 py-3 bg-[#F6B81A] text-[#17211C] font-display text-[28px] leading-[1.3] inline-flex items-center justify-center gap-2"
              >
                <Camera className="w-6 h-6 shrink-0" strokeWidth={2.75} aria-hidden="true" />
                <span>نئی تصویر</span>
              </button>
            </div>
          )}

          {/* Status: need_better_photo */}
          {result.status === 'need_better_photo' && (
            <div className="space-y-4">
              <div className="sign-card bg-[#F6B81A] text-[#17211C] p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <Camera className="w-7 h-7 text-[#17211C] shrink-0" strokeWidth={2.75} aria-hidden="true" />
                  <h1 className="font-display text-[30px] leading-[1.35] pt-0.5 pb-1">
                    صاف تصویر درکار ہے
                  </h1>
                </div>
                <p className="font-urdu text-[18px] font-bold leading-[1.8]">
                  {result.photo_request_ur ||
                    'خراب حصے کے قریب سے صاف اور روشنی میں تصویر لے کر بھیجیں۔'}
                </p>
              </div>

              <button
                type="button"
                onClick={onUploadNewPhoto}
                className="sign-btn w-full min-h-[60px] px-5 py-3 bg-[#0B4F3A] text-[#FBF5E6] font-display text-[28px] leading-[1.3] inline-flex items-center justify-center gap-2"
              >
                <Camera className="w-6 h-6 text-[#F6B81A] shrink-0" strokeWidth={2.5} aria-hidden="true" />
                <span>نئی تصویر</span>
              </button>
            </div>
          )}

          {/* Status: nothing_wrong */}
          {result.status === 'nothing_wrong' && (
            <div className="space-y-4">
              <div className="sign-card bg-[#FBF5E6] text-[#17211C] p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-8 h-8 text-[#0B4F3A] shrink-0" strokeWidth={2.75} aria-hidden="true" />
                  <h1 className="font-display text-[32px] text-[#0B4F3A] leading-[1.35] pt-0.5 pb-1">
                    کوئی خرابی نہیں
                  </h1>
                </div>
                <p className="font-urdu text-[18px] font-bold text-[#17211C] leading-[1.7]">
                  {result.item_ur}
                </p>
                <p className="font-urdu text-[17px] font-medium text-[#17211C] leading-[1.8]">
                  تصویر کے مطابق اس حصے میں کوئی ٹوٹ پھوٹ یا ڈھیلا پن نظر نہیں آ رہا۔
                </p>
              </div>

              {canCorrectPoint && !isCorrecting && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setZoomed(false);
                      setPickedPoint(null);
                      setPickMode(true);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="min-h-[48px] px-3 font-urdu text-[16px] font-bold text-[#17211C] underline underline-offset-4"
                  >
                    یہ حصہ نہیں؟
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onUploadNewPhoto}
                className="sign-btn w-full min-h-[60px] px-5 py-3 bg-[#0B4F3A] text-[#FBF5E6] font-display text-[28px] leading-[1.3] inline-flex items-center justify-center gap-2"
              >
                <Camera className="w-6 h-6 text-[#F6B81A] shrink-0" strokeWidth={2.5} aria-hidden="true" />
                <span>نئی تصویر</span>
              </button>
            </div>
          )}

          {/* Secondary smaller controls BELOW the main button: hide mark, zoom, tools list, Developer JSON */}
          <div className="pt-2 space-y-4 border-t-[3px] border-[#17211C]/20">
            {result.box_2d && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowMark((prev) => !prev)}
                  className="sign-btn-sm min-h-[48px] px-3.5 bg-[#FBF5E6] text-[#17211C] font-urdu text-[16px] font-bold inline-flex items-center gap-1.5"
                >
                  {showMark ? (
                    <EyeOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{showMark ? 'نشان چھپائیں' : 'نشان دکھائیں'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setZoomed((prev) => !prev)}
                  className={`sign-btn-sm min-h-[48px] px-3.5 font-urdu text-[16px] font-bold inline-flex items-center gap-1.5 ${
                    zoomed
                      ? 'bg-[#17211C] text-[#F6B81A]'
                      : 'bg-[#FBF5E6] text-[#17211C]'
                  }`}
                >
                  {zoomed ? (
                    <ZoomOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ZoomIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{zoomed ? 'پوری تصویر' : 'قریب سے دیکھیں'}</span>
                </button>
              </div>
            )}

            {result.tools_ur.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="font-urdu text-[18px] font-bold text-[#17211C]">
                  ضروری اوزار
                </h2>

                <ul className="border-[4px] border-[#17211C] rounded-[16px] overflow-hidden divide-y-[3px] divide-[#17211C] bg-[#FBF5E6]">
                  {result.tools_ur.map((tool, index) => {
                    const ready = Boolean(checkedTools[index]);
                    return (
                      <li key={`${tool}-${index}`}>
                        <button
                          type="button"
                          onClick={() =>
                            setCheckedTools((prev) => ({ ...prev, [index]: !prev[index] }))
                          }
                          className="w-full min-h-[50px] px-3.5 py-2.5 flex items-center gap-3 text-right"
                        >
                          <span
                            className={`w-6 h-6 rounded-[6px] border-[3px] border-[#17211C] flex items-center justify-center shrink-0 ${
                              ready ? 'bg-[#0B4F3A] text-[#FBF5E6]' : 'bg-[#FBF5E6]'
                            }`}
                            aria-hidden="true"
                          >
                            {ready && <Check className="w-4 h-4" strokeWidth={3.5} />}
                          </span>
                          <span
                            className={`font-urdu text-[16px] font-bold flex-1 leading-[1.6] ${
                              ready ? 'line-through opacity-55' : 'text-[#17211C]'
                            }`}
                          >
                            {tool}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <DeveloperJsonToggle
              title="Diagnosis JSON"
              data={result}
              filename={`ustaad-${record.id}.json`}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
