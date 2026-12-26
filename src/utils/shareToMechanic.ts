import type { InspectionRecord } from '../types/ustaad';
import { computeCircleGeometry } from './circlePath';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تصویر لوڈ نہیں ہو سکی'));
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 3);
}

/**
 * Generates one signboard PNG containing the photo, the hand-drawn yellow/ink
 * circle (if box_2d is present), and the Urdu fault text.
 */
export async function buildMechanicShareImage(record: InspectionRecord): Promise<Blob> {
  const img = await loadImage(record.imageUrl);
  const { result } = record;

  const canvasW = 1080;
  const pad = 44;
  const photoMaxW = canvasW - pad * 2;
  const photoMaxH = 760;

  const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
  let drawW = photoMaxW;
  let drawH = Math.round(drawW / ratio);
  if (drawH > photoMaxH) {
    drawH = photoMaxH;
    drawW = Math.round(drawH * ratio);
  }

  const headerH = 128;
  const footerH = 260;
  const canvasH = headerH + drawH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Workshop signboard background + outer border
  ctx.fillStyle = '#FBF5E6';
  ctx.fillRect(0, 0, canvasW, canvasH);

  ctx.fillStyle = result.status === 'call_professional' ? '#C8321F' : '#0B4F3A';
  ctx.fillRect(0, 0, canvasW, headerH);
  ctx.fillStyle = '#F6B81A';
  ctx.fillRect(0, headerH - 10, canvasW, 10);

  // Header label
  ctx.fillStyle = result.status === 'call_professional' ? '#FFFFFF' : '#F6B81A';
  ctx.font = 'bold 52px "Lalezar", "Noto Naskh Arabic", sans-serif';
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillText(
    result.status === 'call_professional' ? 'کاریگر کو بلائیں' : 'استاد — خرابی کی تفصیل',
    canvasW / 2,
    80
  );

  // Photo centered inside frame
  const photoX = Math.round((canvasW - drawW) / 2);
  const photoY = headerH + 28;
  ctx.fillStyle = '#17211C';
  ctx.fillRect(photoX - 6, photoY - 6, drawW + 12, drawH + 12);
  ctx.drawImage(img, photoX, photoY, drawW, drawH);

  // Hand-drawn yellow-over-ink circle using the exact shared geometry
  if (result.box_2d) {
    const geom = computeCircleGeometry(result.box_2d, img.naturalWidth, img.naturalHeight);
    const scaleX = drawW / geom.vw;
    const scaleY = drawH / geom.vh;
    const path2d = new Path2D(geom.path);

    ctx.save();
    ctx.beginPath();
    ctx.rect(photoX, photoY, drawW, drawH);
    ctx.clip();
    ctx.translate(photoX, photoY);
    ctx.scale(scaleX, scaleY);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = '#17211C';
    ctx.lineWidth = 38;
    ctx.stroke(path2d);

    ctx.strokeStyle = '#F6B81A';
    ctx.lineWidth = 22;
    ctx.stroke(path2d);
    ctx.restore();
  }

  // Urdu item + fault below photo
  const textY = photoY + drawH + 62;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';

  ctx.fillStyle = result.status === 'call_professional' ? '#C8321F' : '#0B4F3A';
  ctx.font = '700 30px "Noto Naskh Arabic", sans-serif';
  ctx.fillText(result.item_ur, canvasW / 2, textY, photoMaxW);

  const mainText = result.fault_ur || result.safety_ur || result.item_ur;
  ctx.fillStyle = '#17211C';
  ctx.font = 'bold 42px "Lalezar", "Noto Naskh Arabic", sans-serif';
  const lines = wrapCanvasText(ctx, mainText, photoMaxW - 24);
  lines.forEach((line, idx) => {
    ctx.fillText(line, canvasW / 2, textY + 58 + idx * 54, photoMaxW - 24);
  });

  // Outer ink border
  ctx.strokeStyle = '#17211C';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, canvasW - 10, canvasH - 10);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('تصویر تیار نہیں ہو سکی'));
      },
      'image/png',
      0.95
    );
  });
}

export function buildMechanicWhatsAppUrl(record: InspectionRecord): string {
  const { result } = record;
  const lines: string[] = [
    result.status === 'call_professional' ? 'استاد — فوری کاریگر درکار ہے' : 'استاد — مرمت کی تفصیل',
    `چیز: ${result.item_ur}`,
  ];
  if (result.fault_ur) lines.push(`مسئلہ: ${result.fault_ur}`);
  if (result.safety_ur) lines.push(`احتیاط: ${result.safety_ur}`);
  if (record.source === 'preloaded') lines.push('(3D sample)');
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export type MechanicShareOutcome =
  | { mode: 'shared' }
  | { mode: 'cancelled' }
  | { mode: 'downloaded'; waUrl: string };

/**
 * Tries Web Share API with the PNG file. Falls back to downloading the PNG
 * and returning a safe wa.me link with the Urdu fault text.
 */
export async function shareToMechanic(record: InspectionRecord): Promise<MechanicShareOutcome> {
  const blob = await buildMechanicShareImage(record);
  const filename = `ustaad-${record.source === 'preloaded' ? 'sample' : 'fault'}.png`;
  const shareText = [
    record.result.item_ur,
    record.result.fault_ur,
    record.result.status === 'call_professional' ? record.result.safety_ur : null,
  ]
    .filter(Boolean)
    .join(' — ');
  const waUrl = buildMechanicWhatsAppUrl(record);

  const file = new File([blob], filename, { type: 'image/png' });
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };

  if (typeof nav.share === 'function' && typeof nav.canShare === 'function') {
    try {
      if (nav.canShare({ files: [file] })) {
        await nav.share({
          files: [file],
          title: 'استاد',
          text: shareText,
        });
        return { mode: 'shared' };
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { mode: 'cancelled' };
      }
      // Fall through to download + wa.me fallback
    }
  }

  // Fallback: download the PNG image and provide the wa.me link
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);

  // Trigger wa.me link in a new tab safely without window.open popup blocking where possible
  const waAnchor = document.createElement('a');
  waAnchor.href = waUrl;
  waAnchor.target = '_blank';
  waAnchor.rel = 'noopener noreferrer';
  document.body.appendChild(waAnchor);
  waAnchor.click();
  waAnchor.remove();

  return { mode: 'downloaded', waUrl };
}
