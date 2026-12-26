import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, ClipboardCopy, Code2, Download } from 'lucide-react';

interface DeveloperJsonToggleProps {
  title: string;
  data: object;
  filename: string;
}

export function DeveloperJsonToggle({ title, data, filename }: DeveloperJsonToggleProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const formatted = useMemo(() => JSON.stringify(data, null, 2), [data]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([formatted], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="pt-1" dir="ltr">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 min-h-[48px] px-2 text-[14px] font-bold text-[#17211C] underline underline-offset-4"
      >
        <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Developer JSON</span>
        {open ? (
          <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="mt-2 bg-[#FBF5E6] border-[4px] border-[#17211C] rounded-[16px] overflow-hidden max-w-full">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b-[3px] border-[#17211C] bg-[#F6B81A]">
            <span className="text-[14px] font-bold text-[#17211C] truncate">{title}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 text-[13px] font-bold text-[#17211C] bg-[#FBF5E6] border-[2px] border-[#17211C] rounded-[10px]"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#0B4F3A]" aria-hidden="true" />
                ) : (
                  <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 text-[13px] font-bold text-[#17211C] bg-[#FBF5E6] border-[2px] border-[#17211C] rounded-[10px]"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save</span>
              </button>
            </div>
          </div>

          <pre className="p-3 bg-[#17211C] text-[#FBF5E6] font-mono text-xs leading-relaxed overflow-x-auto max-w-full">
            <code>{formatted}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
