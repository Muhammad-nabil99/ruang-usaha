const STEPS = [
  {
    number: '1',
    title: 'Buat Akun Kura Flow-In',
    description:
      'Atur kategori pemasukan, pengeluaran, dan dompet/rekening bisnis sesuai struktur operasional usaha Anda dalam hitungan menit.',
  },
  {
    number: '2',
    title: 'Catat atau Impor Transaksi',
    description:
      'Input transaksi harian dari kasir atau unggah mutasi rekening secara massal agar seluruh data langsung terkelompok otomatis.',
  },
  {
    number: '3',
    title: 'Pantau & Analisis',
    description:
      'Lihat kesehatan cashflow lewat grafik otomatis, pantau rasio laba bersih, dan unduh laporan bulanan kapan saja dibutuhkan.',
  },
];

export function HowItWorksSection() {
  return (
    <section className="py-20 sm:py-24 bg-white/45 backdrop-blur-lg border-y border-white/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-14">
          <p className="text-xs font-bold tracking-[0.14em] uppercase text-[#2563EB]">
            Cara Kerja
          </p>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] text-balance">
            Mulai Rapi dalam 3 Langkah Sederhana
          </h2>
          <p className="mt-3 text-base text-[#0F172A]/70 leading-relaxed">
            Tanpa instalasi rumit dan tanpa perlu latar belakang akuntansi. Siap
            digunakan tim Anda hari ini juga.
          </p>
        </div>

        <div className="relative">
          {/* Connecting Line (Desktop) */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-6 left-[calc(16.666%-0px)] right-[calc(16.666%-0px)] h-px border-t-2 border-dashed border-[#3B82F6]/35"
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
            {STEPS.map((step) => (
              <div
                key={step.number}
                className="relative flex flex-col rounded-3xl glass-surface p-7"
              >
                <div className="relative z-10 w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0284C7] text-white font-display text-lg font-bold inline-flex items-center justify-center shrink-0 shadow-[0_10px_24px_-8px_rgba(37,99,235,0.55)]">
                  {step.number}
                </div>
                <h3 className="mt-6 font-display text-xl font-bold text-[#0F172A]">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm sm:text-base text-[#0F172A]/70 leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
