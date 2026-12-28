import React from 'react';
import type { PageId } from '../types';

function Bone({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`kf-skeleton rounded-lg ${className}`} />;
}

function TableSkeleton({ rows = 5, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex items-center gap-4 border-b border-[#F1F5F9] bg-[#F8FAFC] px-4 py-3.5">
        {Array.from({ length: cols }).map((_, i) => (
          <Bone key={i} className={`h-3 ${i === 0 ? 'w-24' : 'flex-1'}`} />
        ))}
      </div>
      <div className="divide-y divide-[#F1F5F9] p-4 space-y-3">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-4 pt-3 first:pt-0">
            {Array.from({ length: cols }).map((_, c) => (
              <Bone
                key={c}
                className={`h-4 ${c === 0 ? 'w-28' : c === cols - 1 ? 'w-16' : 'flex-1'}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Memuat ringkasan"
      className="flex flex-col gap-2.5 pt-2.5 min-w-0 w-full lg:flex-1 lg:min-h-0 lg:overflow-hidden"
    >
      {/* Header + Period Tabs */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <Bone className="h-6 w-32" />
        <div className="flex items-center gap-1.5 rounded-xl border border-white/80 bg-[#DBEAFE]/45 p-1">
          <Bone className="h-6 w-14 rounded-lg" />
          <Bone className="h-6 w-16 rounded-lg" />
          <Bone className="h-6 w-14 rounded-lg" />
          <Bone className="h-6 w-14 rounded-lg" />
        </div>
      </div>

      {/* 3-Column Financial Panel: Kas | Pengeluaran | Pemasukan */}
      <div className="overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col lg:flex-[1.48] lg:min-h-0">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y divide-[#E2E8F0] lg:divide-x lg:divide-y-0 lg:flex-1 lg:min-h-0">
          {/* Col 1: Kas */}
          <div className="flex flex-col justify-between p-3.5 xl:p-4 gap-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <Bone className="h-4 w-16" />
                <Bone className="h-6 w-6 rounded-lg" />
              </div>
              {/* Luminous Hero Card Shimmer */}
              <div className="rounded-2xl bg-gradient-to-br from-[#2563EB]/20 via-[#3B82F6]/15 to-[#0284C7]/20 p-3.5 space-y-2">
                <Bone className="h-3 w-24 bg-white/60" />
                <Bone className="h-7 w-40 bg-white/70" />
                <Bone className="h-4 w-28 rounded-md bg-white/50" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-2.5 space-y-1.5">
                  <Bone className="h-2.5 w-20" />
                  <Bone className="h-4 w-24" />
                </div>
                <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-2.5 space-y-1.5">
                  <Bone className="h-2.5 w-20" />
                  <Bone className="h-4 w-24" />
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Bone className="h-3 w-28" />
              <Bone className="h-16 w-full rounded-xl" />
              <Bone className="h-12 w-full rounded-xl" />
            </div>
          </div>

          {/* Col 2: Pengeluaran */}
          <div className="flex flex-col justify-between p-3.5 xl:p-4 gap-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <Bone className="h-4 w-28" />
                <Bone className="h-6 w-6 rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Bone className="h-3 w-32" />
                <Bone className="h-7 w-44" />
                <Bone className="h-3 w-36" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-2.5 space-y-1.5">
                  <Bone className="h-2.5 w-20" />
                  <Bone className="h-4 w-16" />
                </div>
                <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-2.5 space-y-1.5">
                  <Bone className="h-2.5 w-20" />
                  <Bone className="h-4 w-16" />
                </div>
              </div>
            </div>
            <div className="space-y-2.5">
              <Bone className="h-3.5 w-full rounded-md" />
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between gap-2">
                  <Bone className="h-3 w-32" />
                  <Bone className="h-3 w-20" />
                </div>
              ))}
            </div>
          </div>

          {/* Col 3: Pemasukan */}
          <div className="flex flex-col justify-between p-3.5 xl:p-4 gap-3 md:col-span-2 lg:col-span-1">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <Bone className="h-4 w-24" />
                <Bone className="h-6 w-6 rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Bone className="h-3 w-28" />
                <Bone className="h-7 w-44" />
                <Bone className="h-3 w-36" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-2.5 space-y-1.5">
                  <Bone className="h-2.5 w-20" />
                  <Bone className="h-4 w-24" />
                </div>
                <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-2.5 space-y-1.5">
                  <Bone className="h-2.5 w-20" />
                  <Bone className="h-4 w-24" />
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Bone className="h-16 w-full rounded-xl" />
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center justify-between gap-2">
                  <Bone className="h-3 w-36" />
                  <Bone className="h-3 w-20" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 3 Operational Cards */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3 lg:flex-[0.58] lg:min-h-0">
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-3.5 xl:p-4 gap-2.5"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
              <Bone className="h-4 w-32" />
              <Bone className="h-3.5 w-14" />
            </div>
            <div className="space-y-2">
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Bone className="h-7 w-7 shrink-0 rounded-lg" />
                    <div className="space-y-1 flex-1">
                      <Bone className="h-3 w-3/4" />
                      <Bone className="h-2.5 w-1/2" />
                    </div>
                  </div>
                  <Bone className="h-3.5 w-16 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function PageSkeleton({ page }: { page: PageId }) {
  if (page === 'dashboard') {
    return <DashboardSkeleton />;
  }

  if (page === 'pos') {
    return (
      <section aria-busy="true" aria-label="Memuat kasir" className="flex flex-col gap-3 pt-2 w-full">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Bone className="h-6 w-36" />
            <Bone className="h-3.5 w-56" />
          </div>
          <div className="flex gap-2">
            <Bone className="h-9 w-48 rounded-xl" />
            <Bone className="h-9 w-36 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <Bone className="h-9 w-9 rounded-xl" />
                <Bone className="h-5 w-14 rounded-full" />
              </div>
              <Bone className="h-4 w-4/5" />
              <Bone className="h-3 w-1/2" />
              <Bone className="h-5 w-24" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (page === 'finance') {
    return (
      <section aria-busy="true" aria-label="Memuat keuangan" className="pt-4 space-y-4 w-full">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Bone className="h-6 w-44" />
            <Bone className="h-3.5 w-64" />
          </div>
          <div className="flex gap-2">
            <Bone className="h-9 w-32 rounded-full" />
            <Bone className="h-9 w-36 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-4">
              <Bone className="h-11 w-11 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-1.5">
                <Bone className="h-3 w-28" />
                <Bone className="h-2.5 w-20" />
                <Bone className="h-5 w-32" />
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`flex items-center gap-3.5 rounded-2xl border p-4 ${
                i === 2
                  ? 'border-[#2563EB]/25 bg-gradient-to-br from-[#2563EB]/15 to-[#0284C7]/15'
                  : 'border-[#E2E8F0] bg-white'
              }`}
            >
              <Bone className="h-11 w-11 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-1.5">
                <Bone className="h-3 w-24" />
                <Bone className="h-2.5 w-32" />
                <Bone className="h-5 w-36" />
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.7fr_1fr]">
          <TableSkeleton rows={5} cols={4} />
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <Bone className="h-4 w-36" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center justify-between py-1">
                <Bone className="h-3.5 w-40" />
                <Bone className="h-3.5 w-24" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // Products, History, Reports, Debts, Data, Profile, SuperAdmin
  const kpiCount = page === 'reports' ? 8 : page === 'history' ? 6 : 4;
  const kpiCols =
    page === 'reports'
      ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-8'
      : page === 'history'
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
      : 'grid-cols-2 sm:grid-cols-4';

  return (
    <section
      aria-busy="true"
      aria-label="Memuat halaman"
      className="flex flex-col gap-3 pt-2 min-w-0 w-full lg:flex-1 lg:min-h-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Bone className="h-6 w-44" />
          <Bone className="h-3.5 w-64" />
        </div>
        <div className="flex gap-2">
          <Bone className="h-9 w-28 rounded-xl" />
          <Bone className="h-9 w-36 rounded-xl" />
        </div>
      </div>

      {/* Filter Bar Skeleton */}
      <div className="flex flex-wrap gap-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <Bone key={i} className="h-9 w-36 rounded-xl" />
        ))}
      </div>

      {/* KPI Strip Skeleton */}
      <div className={`grid gap-2.5 ${kpiCols}`}>
        {Array.from({ length: kpiCount }).map((_, i) => (
          <div
            key={i}
            className={`rounded-xl border p-3 space-y-2 ${
              i === kpiCount - 1
                ? 'border-[#2563EB]/25 bg-gradient-to-br from-[#2563EB]/15 to-[#0284C7]/15'
                : 'border-[#E2E8F0] bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <Bone className="h-3 w-20" />
              <Bone className="h-6 w-6 rounded-lg" />
            </div>
            <Bone className="h-5 w-24" />
          </div>
        ))}
      </div>

      <TableSkeleton rows={5} cols={6} />
    </section>
  );
}

export function AppBootSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Menyiapkan ruang kerja"
      className="flex min-h-dvh bg-blue-mesh overflow-x-hidden"
    >
      {/* Sidebar Skeleton (Desktop) */}
      <aside className="hidden md:flex w-[240px] shrink-0 flex-col justify-between border-r border-white/70 bg-white/75 backdrop-blur-md p-4">
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <Bone className="h-10 w-10 rounded-2xl shrink-0" />
            <div className="space-y-1.5 flex-1">
              <Bone className="h-4 w-28" />
              <Bone className="h-2.5 w-20" />
            </div>
          </div>
          <div className="space-y-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2.5 px-2.5 py-2">
                <Bone className="h-4 w-4 rounded-md shrink-0" />
                <Bone className="h-3.5 flex-1" />
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white p-2.5">
          <Bone className="h-9 w-9 rounded-xl shrink-0" />
          <div className="flex-1 space-y-1.5">
            <Bone className="h-3 w-24" />
            <Bone className="h-2.5 w-32" />
          </div>
        </div>
      </aside>

      {/* Main Content Skeleton */}
      <main className="min-w-0 flex-1 max-w-[1600px] mx-auto px-3 sm:px-4 md:px-6 lg:px-7 pt-2.5 pb-3 flex flex-col lg:h-dvh lg:overflow-hidden">
        <DashboardSkeleton />
      </main>
    </div>
  );
}
