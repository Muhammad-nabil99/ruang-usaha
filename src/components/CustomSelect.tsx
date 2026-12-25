import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

interface ParsedOption {
  type: 'option';
  value: string;
  label: string;
  disabled?: boolean;
}

interface ParsedGroup {
  type: 'group';
  label: string;
  options: ParsedOption[];
}

type ParsedEntry = ParsedOption | ParsedGroup;

function extractText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return '';
}

function parseSelectChildren(children: React.ReactNode): ParsedEntry[] {
  const entries: ParsedEntry[] = [];

  const visit = (nodes: React.ReactNode) => {
    React.Children.forEach(nodes, (child) => {
      if (!React.isValidElement(child)) return;

      if (child.type === React.Fragment) {
        visit((child.props as { children?: React.ReactNode }).children);
        return;
      }

      if (child.type === 'option') {
        const props = child.props as {
          value?: string | number;
          disabled?: boolean;
          children?: React.ReactNode;
        };
        const label = extractText(props.children).trim();
        const value = props.value !== undefined ? String(props.value) : label;
        entries.push({
          type: 'option',
          value,
          label: label || value,
          disabled: props.disabled,
        });
        return;
      }

      if (child.type === 'optgroup') {
        const props = child.props as {
          label?: string;
          children?: React.ReactNode;
        };
        const groupOptions: ParsedOption[] = [];
        React.Children.forEach(props.children, (opt) => {
          if (!React.isValidElement(opt) || opt.type !== 'option') return;
          const optProps = opt.props as {
            value?: string | number;
            disabled?: boolean;
            children?: React.ReactNode;
          };
          const label = extractText(optProps.children).trim();
          const value = optProps.value !== undefined ? String(optProps.value) : label;
          groupOptions.push({
            type: 'option',
            value,
            label: label || value,
            disabled: optProps.disabled,
          });
        });
        entries.push({
          type: 'group',
          label: props.label || '',
          options: groupOptions,
        });
      }
    });
  };

  visit(children);
  return entries;
}

export interface CustomSelectProps {
  id?: string;
  value?: string | number;
  onChange?: (e: { target: { value: string } }) => void;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  title?: string;
  'aria-label'?: string;
  children?: React.ReactNode;
}

export function CustomSelect({
  id,
  value,
  onChange,
  className = '',
  disabled = false,
  title,
  'aria-label': ariaLabel,
  children,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

  const entries = useMemo(() => parseSelectChildren(children), [children]);
  const flatOptions = useMemo(() => {
    const out: ParsedOption[] = [];
    for (const entry of entries) {
      if (entry.type === 'option') out.push(entry);
      else out.push(...entry.options);
    }
    return out;
  }, [entries]);

  const currentVal = value !== undefined && value !== null ? String(value) : '';
  const selectedOption =
    flatOptions.find((o) => o.value === currentVal) || flatOptions[0] || null;

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(260, flatOptions.length * 36 + 16);
    const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    setMenuStyle({
      position: 'fixed',
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 180) - 8)),
      width: Math.max(rect.width, 160),
      ...(openUpward
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
      zIndex: 9999,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, flatOptions.length]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open]);

  const handleSelect = (opt: ParsedOption) => {
    if (opt.disabled) return;
    setOpen(false);
    onChange?.({ target: { value: opt.value } });
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`kf-select-trigger inline-flex items-center justify-between gap-2 text-left transition-colors ${className} ${
          open ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20' : ''
        }`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : 'Pilih...'}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#2563EB] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={menuStyle}
            className="kf-scrollbar max-h-64 overflow-y-auto rounded-xl border border-[#bfdbfe] bg-white p-1 shadow-[0_18px_42px_-12px_rgba(37,99,235,0.28)]"
          >
            {entries.map((entry, idx) => {
              if (entry.type === 'group') {
                return (
                  <div key={`grp-${entry.label}-${idx}`} className="py-1">
                    {entry.label && (
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                        {entry.label}
                      </div>
                    )}
                    {entry.options.map((opt) => {
                      const isSelected = opt.value === currentVal;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={opt.disabled}
                          onClick={() => handleSelect(opt)}
                          className={`kf-select-option flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                            isSelected
                              ? 'bg-[#EFF6FF] font-bold text-[#1D4ED8]'
                              : 'bg-white text-[#0F172A]'
                          } disabled:cursor-not-allowed disabled:opacity-45`}
                        >
                          <span className="truncate">{opt.label}</span>
                          {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                );
              }

              const isSelected = entry.value === currentVal;
              return (
                <button
                  key={`${entry.value}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={entry.disabled}
                  onClick={() => handleSelect(entry)}
                  className={`kf-select-option flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#EFF6FF] font-bold text-[#1D4ED8]'
                      : 'bg-white text-[#0F172A]'
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <span className="truncate">{entry.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
