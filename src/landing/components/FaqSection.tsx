import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { FAQ_ITEMS } from '../data/landingData';

export function FaqSection() {
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0].id);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? '' : id));
  };

  return (
    <section
      id="faq"
      className="py-20 sm:py-24 border-t border-white/80 scroll-mt-20"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold tracking-[0.14em] uppercase text-[#2563EB]">
            FAQ · Pertanyaan Umum
          </p>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] text-balance">
            Hal yang Sering Ditanyakan Sebelum Memulai
          </h2>
          <p className="mt-3 text-base text-[#0F172A]/70">
            Jawaban singkat seputar keamanan data, kemudahan penggunaan, dan fleksibilitas
            paket Kura Flow-In.
          </p>
        </div>

        <div className="space-y-3.5">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;

            return (
              <div
                key={item.id}
                className={`rounded-2xl transition-all duration-150 overflow-hidden ${
                  isOpen
                    ? 'glass-surface-strong border-l-4 border-l-[#2563EB]'
                    : 'glass-surface hover:bg-white/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  aria-expanded={isOpen}
                  aria-controls={`${item.id}-panel`}
                  className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB]"
                >
                  <span className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                    {item.question}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 transition-colors ${
                      isOpen
                        ? 'bg-[#DBEAFE] text-[#2563EB]'
                        : 'bg-white/80 text-[#2563EB] border border-[#2563EB]/15'
                    }`}
                  >
                    {isOpen ? (
                      <Minus className="w-4 h-4 stroke-[2.25]" />
                    ) : (
                      <Plus className="w-4 h-4 stroke-[2.25]" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div
                    id={`${item.id}-panel`}
                    className="px-6 pb-6 text-sm sm:text-base text-[#0F172A]/74 leading-relaxed"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
