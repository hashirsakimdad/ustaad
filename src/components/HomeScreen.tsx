import React, { useRef } from 'react';
import { Camera, ChevronLeft } from 'lucide-react';
import { ATTACHED_HINGE_INSPECTION } from '../data/defaultInspection';

interface HomeScreenProps {
  onSelectPhoto: (file: File) => void;
  onOpenSample: () => void;
}

export function HomeScreen({ onSelectPhoto, onOpenSample }: HomeScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onSelectPhoto(file);
    }
    event.target.value = '';
  };

  return (
    <main
      dir="rtl"
      lang="ur"
      className="min-h-screen w-full bg-[#0B4F3A] p-[14px] flex flex-col overflow-x-clip"
    >
      {/* Outer 5px yellow signboard frame */}
      <div className="flex-1 w-full border-[5px] border-[#F6B81A] rounded-[20px] p-[6px] flex flex-col">
        {/* Inner 2px yellow signboard frame */}
        <div className="flex-1 w-full border-2 border-[#F6B81A] rounded-[12px] px-4 py-6 flex flex-col items-center justify-between gap-6">
          {/* Top tagline between two yellow rules + painted display wordmark */}
          <div className="w-full flex flex-col items-center text-center pt-1">
            <div className="w-full flex items-center gap-3">
              <span className="h-[2px] flex-1 bg-[#F6B81A]" aria-hidden="true" />
              <p className="font-urdu text-[16px] font-bold text-[#FBF5E6] shrink-0 leading-normal">
                گھر کی ہر چیز کا
              </p>
              <span className="h-[2px] flex-1 bg-[#F6B81A]" aria-hidden="true" />
            </div>

            <h1
              className="font-display text-[#F6B81A] sign-title-shadow select-none leading-[1.2] pt-3 pb-4 px-3"
              style={{ fontSize: 'clamp(92px, 32vw, 128px)' }}
            >
              استاد
            </h1>

            <p className="bg-[#FBF5E6] text-[#17211C] border-[4px] border-[#17211C] rounded-[16px] px-5 py-2 font-urdu text-[18px] font-bold leading-[1.6]">
              تصویر دکھائیں، حل جانیں
            </p>
          </div>

          {/* Primary action & 3D sample card */}
          <div className="w-full flex flex-col gap-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="sign-btn w-full min-h-[152px] px-4 py-5 bg-[#F6B81A] text-[#17211C] flex flex-col items-center justify-center gap-1"
            >
              <Camera className="w-11 h-11 text-[#17211C] mb-1 shrink-0" strokeWidth={2.75} aria-hidden="true" />
              <span
                className="font-display text-[#17211C] leading-[1.3] pt-0.5 pb-1"
                style={{ fontSize: 'clamp(34px, 10.7vw, 42px)' }}
              >
                تصویر کھینچیں
              </span>
              <span className="font-urdu text-[17px] font-bold text-[#17211C] leading-[1.6]">
                یا گیلری سے چنیں
              </span>
            </button>

            {/* Built-in offline 3D sample card */}
            <button
              type="button"
              onClick={onOpenSample}
              className="sign-btn w-full min-h-[88px] px-3 py-3 bg-[#FBF5E6] text-[#17211C] flex items-center gap-3 text-right"
            >
              <img
                src={ATTACHED_HINGE_INSPECTION.imageUrl}
                alt="دروازے کا قبضہ — 3D sample"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-[12px] object-cover border-[3px] border-[#17211C] bg-[#17211C] shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-urdu text-[18px] font-bold text-[#17211C] truncate leading-[1.5]">
                  {ATTACHED_HINGE_INSPECTION.result.item_ur}
                </p>
                <p className="font-urdu text-[16px] font-medium text-[#17211C] truncate leading-[1.5]">
                  نمونہ، <span dir="ltr" className="inline-block font-bold">3D sample</span>
                </p>
              </div>
              <ChevronLeft className="w-8 h-8 text-[#C8321F] shrink-0" strokeWidth={3.25} aria-hidden="true" />
            </button>
          </div>

          {/* Bottom safety reminder */}
          <p className="w-full text-center font-urdu text-[16px] font-bold text-[#FBF5E6] leading-[1.7] pt-1">
            گیس یا بجلی کا کام ہو تو کاریگر کو بلائیں
          </p>
        </div>
      </div>
    </main>
  );
}
