import React, { useRef, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';

interface FinishViewProps {
  itemUr: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  whatChangedUr: string;
  isDemo?: boolean;
  onBackHome: () => void;
  onReviewSummary: () => void;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تصویر لوڈ نہیں ہو سکی'));
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = x;
  let offsetY = y;

  if (imgRatio > boxRatio) {
    drawW = h * imgRatio;
    offsetX = x - (drawW - w) / 2;
  } else {
    drawH = w / imgRatio;
    offsetY = y - (drawH - h) / 2;
  }

  ctx.fillStyle = '#17211C';
  ctx.fillRect(x, y, w, h);
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();

  ctx.strokeStyle = '#17211C';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.stroke();
}

export function FinishView({
  itemUr,
  beforeImageUrl,
  afterImageUrl,
  whatChangedUr,
  isDemo = false,
  onBackHome,
}: FinishViewProps) {
  // Start at 88% so the loose part on the right side is visible first
  const [splitPct, setSplitPct] = useState(88);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const THUMB_SIZE = 34;
  const THUMB_HALF = THUMB_SIZE / 2;
  const BORDER_WIDTH = 4;
  const sharedPos = `calc(${THUMB_HALF}px + (100% - ${THUMB_SIZE}px) * ${splitPct / 100})`;
  const clipRight = `calc(${THUMB_HALF}px + (100% - ${THUMB_SIZE}px) * ${(100 - splitPct) / 100})`;

  const updateFromClientX = (clientX: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const innerLeft = rect.left + BORDER_WIDTH;
    const innerWidth = rect.width - BORDER_WIDTH * 2;
    const usable = innerWidth - THUMB_SIZE;
    if (usable <= 0) return;
    const raw = ((clientX - innerLeft - THUMB_HALF) / usable) * 100;
    setSplitPct(Math.max(0, Math.min(100, Math.round(raw))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleSaveAsOneImage = async () => {
    setSaveError(null);
    setSaving(true);

    try {
      const [beforeImg, afterImg] = await Promise.all([
        loadImage(beforeImageUrl),
        loadImage(afterImageUrl),
      ]);

      const width = 1080;
      const height = 880;
      const padding = 48;
      const gap = 28;
      const photoW = Math.floor((width - padding * 2 - gap) / 2);
      const photoH = 440;
      const photoY = 210;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      // Workshop paper background with bold signboard border
      ctx.fillStyle = '#FBF5E6';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#0B4F3A';
      ctx.lineWidth = 18;
      ctx.strokeRect(20, 20, width - 40, height - 40);
      ctx.strokeStyle = '#F6B81A';
      ctx.lineWidth = 6;
      ctx.strokeRect(36, 36, width - 72, height - 72);

      // Stamp header
      ctx.fillStyle = '#0B4F3A';
      ctx.font = 'bold 54px "Lalezar", "Noto Naskh Arabic", sans-serif';
      ctx.textAlign = 'center';
      ctx.direction = 'rtl';
      ctx.fillText('ٹھیک ہو گیا', width / 2, 108);

      ctx.fillStyle = '#17211C';
      ctx.font = '700 28px "Noto Naskh Arabic", sans-serif';
      ctx.fillText(itemUr, width / 2, 158);

      // Left = Before ('پہلے' in red), Right = After ('بعد میں' in green)
      drawCoverImage(ctx, beforeImg, padding, photoY, photoW, photoH, 18);
      drawCoverImage(ctx, afterImg, padding + photoW + gap, photoY, photoW, photoH, 18);

      // Tags
      ctx.fillStyle = '#C8321F';
      ctx.fillRect(padding + 16, photoY + 16, 118, 46);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 26px "Noto Naskh Arabic", sans-serif';
      ctx.fillText('پہلے', padding + 75, photoY + 48);

      ctx.fillStyle = '#0B4F3A';
      ctx.fillRect(padding + photoW + gap + photoW - 144, photoY + 16, 128, 46);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('بعد میں', padding + photoW + gap + photoW - 80, photoY + 48);

      // Summary line
      ctx.fillStyle = '#17211C';
      ctx.font = '700 28px "Noto Naskh Arabic", sans-serif';
      ctx.textAlign = 'center';
      ctx.direction = 'rtl';
      ctx.fillText(whatChangedUr, width / 2, photoY + photoH + 80, width - padding * 2 - 40);

      // Footer
      ctx.fillStyle = '#0B4F3A';
      ctx.font = 'bold 26px "Lalezar", "Noto Naskh Arabic", sans-serif';
      ctx.fillText(isDemo ? 'استاد · 3D sample' : 'استاد', width / 2, height - 66);

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = 'ustaad-before-after.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setSaveError('تصویر محفوظ نہیں ہو سکی، دوبارہ کوشش کریں۔');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main
      dir="rtl"
      lang="ur"
      className="min-h-screen w-full bg-[#FBF5E6] px-4 py-8 flex flex-col items-center justify-center gap-6 overflow-x-clip"
    >
      {/* Green rubber stamp: 6px outer border + 2px inner border, rotated -6deg, lands once in 0.35s */}
      <div className="pt-2 pb-1 flex flex-col items-center gap-3 text-center">
        <div className="animate-stamp-land inline-block border-[6px] border-[#0B4F3A] rounded-[16px] p-[5px] bg-[#FBF5E6]">
          <div className="border-2 border-[#0B4F3A] rounded-[10px] px-6 py-2">
            <h1
              className="font-display text-[#0B4F3A] leading-[1.3] pt-0.5 pb-1 whitespace-nowrap"
              style={{ fontSize: 'clamp(34px, 10.5vw, 44px)' }}
            >
              ٹھیک ہو گیا
            </h1>
          </div>
        </div>

        <p className="font-urdu text-[18px] font-bold text-[#17211C] pt-1 leading-[1.6]">
          {itemUr}
        </p>

        {isDemo && (
          <p className="font-urdu text-[16px] font-bold text-[#17211C]">
            <span dir="ltr" className="inline-block">3D sample</span> — محفوظ شدہ ڈیمو نتیجہ
          </p>
        )}
      </div>

      {/* Single Before/After photo with draggable divider (LTR so Before=Left, After=Right) */}
      <div className="w-full space-y-2">
        <div
          ref={frameRef}
          dir="ltr"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative w-full aspect-square sign-panel overflow-hidden bg-[#17211C] select-none touch-none cursor-ew-resize"
        >
          {/* Base image: AFTER (right side) */}
          <img
            src={afterImageUrl}
            alt="بعد میں"
            draggable={false}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />

          {/* Top clipped image: BEFORE (left side) */}
          <img
            src={beforeImageUrl}
            alt="پہلے"
            draggable={false}
            referrerPolicy="no-referrer"
            style={{ clipPath: `inset(0 ${clipRight} 0 0)` }}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />

          {/* Vertical divider bar + handle (under bottom tags) */}
          <div
            aria-hidden="true"
            style={{ left: sharedPos }}
            className="absolute top-0 bottom-0 z-10 w-[4px] -translate-x-1/2 bg-[#17211C] pointer-events-none"
          >
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#F6B81A] border-[4px] border-[#17211C] flex items-center justify-center">
              <span className="flex gap-1">
                <span className="w-[3px] h-4 bg-[#17211C] rounded-full" />
                <span className="w-[3px] h-4 bg-[#17211C] rounded-full" />
              </span>
            </div>
          </div>

          {/* Tags at bottom corners, drawn ABOVE the divider line */}
          <span
            dir="rtl"
            lang="ur"
            className="absolute bottom-3 left-3 z-20 bg-[#C8321F] text-white border-[3px] border-[#17211C] rounded-[10px] px-3 py-1 font-urdu text-[16px] font-bold leading-none pointer-events-none"
          >
            پہلے
          </span>
          <span
            dir="rtl"
            lang="ur"
            className="absolute bottom-3 right-3 z-20 bg-[#0B4F3A] text-white border-[3px] border-[#17211C] rounded-[10px] px-3 py-1 font-urdu text-[16px] font-bold leading-none pointer-events-none"
          >
            بعد میں
          </span>
        </div>

        {/* Real range input aligned to the photo's inner box (matching 4px left/right border) */}
        <div dir="ltr" className="w-full px-[4px]">
          <label htmlFor="before-after-range" className="sr-only">
            پہلے اور بعد میں تصویر کا موازنہ
          </label>
          <input
            id="before-after-range"
            type="range"
            min={0}
            max={100}
            value={splitPct}
            onChange={(e) => setSplitPct(Number(e.target.value))}
            className="divider-range"
            aria-label="پہلے اور بعد میں تصویر کا موازنہ"
          />
        </div>
      </div>

      {/* One-line Urdu change summary */}
      <p className="font-urdu text-[20px] font-bold text-[#17211C] text-center leading-[1.8] px-2 text-balance">
        {whatChangedUr}
      </p>

      {saveError && (
        <p
          role="alert"
          className="w-full sign-panel bg-[#C8321F] text-white font-urdu text-[16px] font-bold px-4 py-3 text-center"
        >
          {saveError}
        </p>
      )}

      {/* Main save button + plain link to fix a new item */}
      <div className="w-full flex flex-col items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => void handleSaveAsOneImage()}
          disabled={saving}
          className="sign-btn w-full min-h-[64px] px-5 py-3 bg-[#0B4F3A] text-[#FBF5E6] font-display text-[30px] leading-[1.3] inline-flex items-center justify-center gap-2.5 disabled:opacity-70"
        >
          {saving ? (
            <Loader2 className="w-6 h-6 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Download className="w-6 h-6 text-[#F6B81A] shrink-0" strokeWidth={2.75} aria-hidden="true" />
          )}
          <span>{saving ? 'محفوظ ہو رہی ہے...' : 'تصویر محفوظ کریں'}</span>
        </button>

        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[48px] px-4 font-urdu text-[18px] font-bold text-[#17211C] underline underline-offset-4"
        >
          نئی چیز ٹھیک کریں
        </button>
      </div>
    </main>
  );
}
