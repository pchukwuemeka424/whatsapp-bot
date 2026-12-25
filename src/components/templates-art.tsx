export function TemplatesHeroArt() {
  return (
    <div className="relative hidden h-[118px] w-[236px] shrink-0 lg:block" aria-hidden>
      <div className="absolute top-4 right-11 h-[86px] w-[158px] rounded-[26px] bg-white shadow-[0_12px_32px_rgba(37,99,235,0.12)] ring-1 ring-sky-100 dark:bg-slate-900 dark:ring-sky-900">
        <div className="absolute top-6 left-5 h-2.5 w-[5.5rem] rounded-full bg-sky-400" />
        <div className="absolute top-11 left-5 h-2.5 w-16 rounded-full bg-sky-300" />
        <div className="absolute right-6 bottom-4 flex gap-1">
          <span className="size-1.5 rounded-full bg-sky-300" />
          <span className="size-1.5 rounded-full bg-sky-300" />
          <span className="size-1.5 rounded-full bg-sky-300" />
        </div>
      </div>
      <span className="absolute top-9 right-1 flex size-[52px] items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_20px_rgba(37,211,102,0.35)]">
        <WhatsAppGlyph className="size-7" />
      </span>
      <span className="absolute top-1 right-[5.1rem] h-3.5 w-[3px] rotate-[-28deg] rounded-full bg-sky-400" />
      <span className="absolute top-0 right-[4.15rem] h-3 w-[3px] rounded-full bg-sky-400" />
      <span className="absolute top-1.5 right-[3.15rem] h-3.5 w-[3px] rotate-[28deg] rounded-full bg-sky-400" />
    </div>
  );
}

export function TemplatesEmptyArt() {
  return (
    <div className="relative mx-auto h-[118px] w-[168px]" aria-hidden>
      <div className="absolute top-6 left-6 h-[78px] w-[112px] rounded-2xl bg-gradient-to-br from-sky-50 to-blue-100 shadow-[0_8px_24px_rgba(37,99,235,0.12)] ring-1 ring-sky-100 dark:from-slate-900 dark:to-sky-950 dark:ring-sky-900">
        <div className="absolute top-5 left-4 h-1.5 w-16 rounded-full bg-sky-300" />
        <div className="absolute top-8 left-4 h-1.5 w-12 rounded-full bg-sky-200" />
        <div className="absolute top-11 left-4 h-1.5 w-14 rounded-full bg-sky-200" />
      </div>
      <span className="absolute right-5 bottom-3 h-9 w-7 rounded-b-md bg-blue-600 shadow-sm">
        <span className="absolute inset-x-0 top-0 h-2 bg-blue-500" />
      </span>
      <span className="absolute top-3 left-8 h-2.5 w-[2px] rotate-[-30deg] rounded-full bg-sky-400" />
      <span className="absolute top-2 left-12 h-2 w-[2px] rounded-full bg-sky-400" />
      <span className="absolute top-3.5 left-[3.4rem] h-2.5 w-[2px] rotate-[30deg] rounded-full bg-sky-400" />
    </div>
  );
}

function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.96.52 3.86 1.5 5.54L2 22l4.78-1.55a10 10 0 0 0 5.26 1.46h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2Zm5.76 13.99c-.24.68-1.4 1.25-1.94 1.33-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.79-4.2-4.93-4.39-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.08.99-2.37.26-.28.57-.35.76-.35h.55c.17 0 .41-.07.64.49.24.58.81 2 .88 2.14.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.16-.3.37-.42.5-.14.14-.28.29-.12.56.16.28.71 1.17 1.53 1.9 1.05.93 1.94 1.22 2.22 1.36.28.14.44.12.6-.07.16-.19.7-.81.88-1.09.19-.28.37-.23.64-.14.26.1 1.67.79 1.96.93.28.14.47.21.54.33.07.12.07.68-.17 1.36Z" />
    </svg>
  );
}
