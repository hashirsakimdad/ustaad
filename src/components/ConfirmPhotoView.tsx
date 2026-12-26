import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';

interface ConfirmPhotoViewProps {
  photoDataUrl: string;
  initialNote?: string;
  onSubmit: (note: string) => void;
  onCancel: () => void;
}

interface SpeechRecognitionResultLike {
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

const MAX_NOTE_LEN = 200;

export function ConfirmPhotoView({
  photoDataUrl,
  initialNote = '',
  onSubmit,
  onCancel,
}: ConfirmPhotoViewProps) {
  const [note, setNote] = useState(initialNote.slice(0, MAX_NOTE_LEN));
  const [speechSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [listening, setListening] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListening(false);
  };

  const handleToggleMic = () => {
    if (listening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    setSpeechNotice(null);
    const recognition = new Ctor();
    recognition.lang = 'ur-PK';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        const text = event.results[i]?.[0]?.transcript?.trim();
        if (text) parts.push(text);
      }
      const spoken = parts.join(' ').trim();
      if (spoken) {
        setNote((prev) => {
          const combined = prev.trim() ? `${prev.trim()} ${spoken}` : spoken;
          return combined.slice(0, MAX_NOTE_LEN);
        });
      }
    };

    recognition.onerror = () => {
      setSpeechNotice('آواز نہیں سنی جا سکی، آپ لکھ کر بتا سکتے ہیں۔');
      setListening(false);
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      recognitionRef.current = null;
      setSpeechNotice('مائیک شروع نہیں ہو سکا، آپ لکھ کر بتا سکتے ہیں۔');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    stopListening();
    onSubmit(note.trim().slice(0, MAX_NOTE_LEN));
  };

  return (
    <div dir="rtl" lang="ur" className="min-h-screen w-full bg-[#FBF5E6] flex flex-col overflow-x-clip">
      <header className="sticky top-0 z-30 bg-[#0B4F3A] border-b-[5px] border-[#F6B81A]">
        <div className="px-4 min-h-[64px] flex items-center justify-between gap-3">
          <span className="font-display text-[34px] text-[#F6B81A] sign-title-shadow-sm leading-[1.2] pt-0.5 pb-1">
            استاد
          </span>
          <button
            type="button"
            onClick={() => {
              stopListening();
              onCancel();
            }}
            className="min-h-[48px] px-2 font-urdu text-[16px] font-bold text-[#FBF5E6] underline underline-offset-4"
          >
            پیچھے جائیں
          </button>
        </div>
      </header>

      <main className="flex-1 w-full px-4 py-5 flex flex-col gap-5">
        <div className="sign-panel overflow-hidden bg-[#17211C]">
          <img
            src={photoDataUrl}
            alt="منتخب شدہ تصویر"
            className="w-full max-h-[320px] object-contain block mx-auto"
          />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="problem-note"
                className="font-display text-[26px] text-[#17211C] leading-[1.3]"
              >
                کیا مسئلہ ہے؟
              </label>
              <span className="font-urdu text-[14px] font-bold text-[#0B4F3A] tabular-nums">
                {note.length}/{MAX_NOTE_LEN}
              </span>
            </div>

            <div className="flex items-stretch gap-2.5">
              <textarea
                id="problem-note"
                rows={2}
                maxLength={MAX_NOTE_LEN}
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, MAX_NOTE_LEN))}
                placeholder="اختیاری: مختصر لکھ دیں..."
                className="flex-1 min-w-0 sign-panel bg-white text-[#17211C] placeholder:text-[#17211C]/50 px-3.5 py-2.5 font-urdu text-[17px] font-bold leading-[1.6] resize-none"
              />

              {speechSupported && (
                <button
                  type="button"
                  onClick={handleToggleMic}
                  aria-label={listening ? 'آواز روکیں' : 'اردو میں بول کر لکھیں'}
                  aria-pressed={listening}
                  className={`sign-btn-sm min-w-[58px] px-3 flex flex-col items-center justify-center gap-1 shrink-0 ${
                    listening
                      ? 'bg-[#C8321F] text-white'
                      : 'bg-[#FBF5E6] text-[#17211C]'
                  }`}
                >
                  {listening ? (
                    <MicOff className="w-6 h-6 shrink-0" strokeWidth={2.75} aria-hidden="true" />
                  ) : (
                    <Mic className="w-6 h-6 shrink-0" strokeWidth={2.75} aria-hidden="true" />
                  )}
                  <span className="font-urdu text-[13px] font-bold leading-none">
                    {listening ? 'رکیں' : 'بولیں'}
                  </span>
                </button>
              )}
            </div>

            {listening && (
              <p role="status" className="font-urdu text-[15px] font-bold text-[#0B4F3A]">
                سن رہا ہے، اردو میں بولیں...
              </p>
            )}

            {speechNotice && (
              <p role="alert" className="font-urdu text-[15px] font-bold text-[#C8321F]">
                {speechNotice}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="sign-btn w-full min-h-[64px] px-5 py-3 bg-[#F6B81A] text-[#17211C] font-display text-[32px] leading-[1.3] inline-flex items-center justify-center gap-2.5"
          >
            <Send className="w-6 h-6 shrink-0" strokeWidth={2.75} aria-hidden="true" />
            <span>استاد کو دکھائیں</span>
          </button>
        </form>
      </main>
    </div>
  );
}
