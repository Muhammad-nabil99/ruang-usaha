interface LogoProps {
  inverted?: boolean;
  brandName?: string;
}

const BRAND_ICON_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-12-16_at_18.01.35_1dfd7520.jpeg';

export function Logo({ inverted = false, brandName = 'Kura Flow-In' }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <span
        className={`w-10 h-10 rounded-xl bg-white inline-flex items-center justify-center shrink-0 overflow-hidden ${
          inverted
            ? 'ring-1 ring-white/25 shadow-[0_6px_18px_-6px_rgba(56,189,248,0.45)]'
            : 'border border-[#2563EB]/15 shadow-[0_6px_16px_-8px_rgba(37,99,235,0.28)]'
        }`}
      >
        <span className="relative w-[34px] h-[21px] overflow-hidden block">
          <img
            src={BRAND_ICON_SRC}
            alt={`Ikon ${brandName}`}
            referrerPolicy="no-referrer"
            className="absolute max-w-none w-[106px] h-[53px] -left-[34px] -top-[11px] select-none pointer-events-none"
          />
        </span>
      </span>
      <span
        className={`font-display text-xl font-bold tracking-tight ${
          inverted ? 'text-white' : 'text-[#0F172A]'
        }`}
      >
        {brandName}
      </span>
    </span>
  );
}
