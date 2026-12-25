import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface TablePaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function TablePagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  className = '',
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  if (totalItems === 0) return null;

  // Build compact page number list (max 5 visible)
  const pages: number[] = [];
  const half = 2;
  let from = Math.max(1, safePage - half);
  let to = Math.min(totalPages, from + 4);
  if (to - from < 4) {
    from = Math.max(1, to - 4);
  }
  for (let p = from; p <= to; p++) {
    pages.push(p);
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-t border-[#e2e8f0]/80 bg-[#f8fafc]/70 px-4 py-2.5 text-xs ${className}`}
    >
      <span className="font-medium text-[#64748b] tabular-nums">
        Menampilkan <strong className="text-[#0f172a]">{start}–{end}</strong> dari{' '}
        <strong className="text-[#0f172a]">{totalItems}</strong> data
      </span>

      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Halaman sebelumnya"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#334155] transition-colors hover:border-[#2563EB]/50 hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        {pages.map((p) => {
          const active = p === safePage;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg px-2 text-xs font-semibold tabular-nums transition-all ${
                active
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'border border-[#e2e8f0] bg-white text-[#334155] hover:border-[#2563EB]/50 hover:text-[#2563EB]'
              }`}
            >
              {p}
            </button>
          );
        })}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Halaman berikutnya"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#334155] transition-colors hover:border-[#2563EB]/50 hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
