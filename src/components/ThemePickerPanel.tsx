import React, { useEffect, useState } from 'react';
import { Check, Palette, RotateCcw } from 'lucide-react';
import {
  APP_THEME_COLORS,
  DEFAULT_APP_THEME,
  loadAppTheme,
  saveAppTheme,
  subscribeAppTheme,
  type AppThemeConfig,
  type ThemeColorId,
  type ThemeStyleMode,
} from '../utils/appTheme';

interface ThemePickerPanelProps {
  compact?: boolean;
  onChanged?: (config: AppThemeConfig) => void;
}

export function ThemePickerPanel({ compact = false, onChanged }: ThemePickerPanelProps) {
  const [theme, setTheme] = useState<AppThemeConfig>(() => loadAppTheme());

  useEffect(() => {
    return subscribeAppTheme((next) => setTheme(next));
  }, []);

  const updateTheme = (next: AppThemeConfig) => {
    setTheme(next);
    saveAppTheme(next);
    onChanged?.(next);
  };

  const handleMode = (mode: ThemeStyleMode) => {
    updateTheme({ ...theme, mode });
  };

  const handleColor = (colorId: ThemeColorId) => {
    updateTheme({ ...theme, colorId });
  };

  const isDefault =
    theme.colorId === DEFAULT_APP_THEME.colorId && theme.mode === DEFAULT_APP_THEME.mode;

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-white shadow-xs"
            style={{
              background:
                theme.mode === 'solid'
                  ? 'var(--ru-p, #2563eb)'
                  : 'linear-gradient(135deg, var(--ru-p, #2563eb), var(--ru-s, #ec4899))',
            }}
          >
            <Palette className="h-4 w-4" />
          </span>
          <div>
            <div className="text-xs font-extrabold text-[#0f172a]">
              Tema &amp; Warna Aplikasi
            </div>
            <div className="text-[11px] text-[#64748b]">
              Pilih hingga 10 warna dalam mode tunggal atau gradasi.
            </div>
          </div>
        </div>

        {!isDefault && (
          <button
            type="button"
            onClick={() => updateTheme(DEFAULT_APP_THEME)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#334155] hover:bg-[#f8fafc]"
          >
            <RotateCcw className="h-3 w-3" />
            Default
          </button>
        )}
      </div>

      {/* Mode Switcher: Gradasi vs Warna Tunggal */}
      <div
        role="tablist"
        aria-label="Jenis pewarnaan tema"
        className="grid grid-cols-2 gap-1 rounded-xl border border-[#e2e8f0] bg-[#eef2f7] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={theme.mode === 'gradient'}
          onClick={() => handleMode('gradient')}
          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
            theme.mode === 'gradient'
              ? 'bg-white text-[#0f172a] shadow-xs ring-1 ring-[#cbd5e1]'
              : 'text-[#64748b] hover:text-[#0f172a]'
          }`}
        >
          Gradasi (2 Warna)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={theme.mode === 'solid'}
          onClick={() => handleMode('solid')}
          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
            theme.mode === 'solid'
              ? 'bg-white text-[#0f172a] shadow-xs ring-1 ring-[#cbd5e1]'
              : 'text-[#64748b] hover:text-[#0f172a]'
          }`}
        >
          Warna Tunggal
        </button>
      </div>

      {/* 10 Color Presets */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {APP_THEME_COLORS.map((preset) => {
          const active = theme.colorId === preset.id;
          const swatchBg =
            theme.mode === 'solid'
              ? preset.primary
              : `linear-gradient(135deg, ${preset.primary} 0%, ${preset.gradientPair} 100%)`;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleColor(preset.id)}
              aria-pressed={active}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all ${
                active
                  ? 'border-[#0f172a] bg-white ring-2 ring-[#0f172a]/15 shadow-xs'
                  : 'border-[#e2e8f0] bg-white/90 hover:bg-white'
              }`}
            >
              <span
                className="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-white shadow-xs"
                style={{ background: swatchBg }}
              >
                {active && <Check className="h-3.5 w-3.5 stroke-[3]" />}
              </span>
              <span className="min-w-0 truncate text-[11px] font-bold text-[#0f172a]">
                {preset.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
