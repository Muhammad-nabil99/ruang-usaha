import { useState } from 'react';
import { Quote, Star } from 'lucide-react';
import { TESTIMONIALS, TestimonialItem } from '../data/landingData';

function AvatarImage({ item }: { item: TestimonialItem }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-12 h-12 rounded-full bg-[#DBEAFE] border border-white flex items-center justify-center text-sm font-bold text-[#1E3A8A] shrink-0">
        {item.initials}
      </div>
    );
  }

  return (
    <img
      src={item.avatar}
      alt={`Foto profil ${item.name}, ${item.role} ${item.company}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-12 h-12 rounded-full object-cover object-top border-2 border-white shadow-xs shrink-0"
    />
  );
}

export function TestimonialsSection() {
  return (
    <section
      id="testimoni"
      className="py-20 sm:py-24 bg-white/40 backdrop-blur-lg border-t border-white/80 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-14">
          <p className="text-xs font-bold tracking-[0.14em] uppercase text-[#2563EB]">
            Testimoni Pengguna
          </p>
          <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] text-balance">
            Cerita Nyata dari Pemilik Usaha di Indonesia
          </h2>
          <p className="mt-3 text-base text-[#0F172A]/70">
            Bagaimana bisnis F&amp;B, agensi kreatif, hingga jaringan ritel menjaga arus
            kas tetap terukur setiap hari.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-7 items-stretch">
          {TESTIMONIALS.map((item) => (
            <figure
              key={item.id}
              className="rounded-3xl glass-surface p-7 flex flex-col justify-between gap-6 hover:bg-white/80 transition-colors"
            >
              <div>
                {/* Quote Icon + 5 Stars */}
                <div className="flex items-center justify-between gap-4">
                  <Quote className="w-8 h-8 text-[#2563EB]" aria-hidden="true" />
                  <div
                    className="flex items-center gap-1"
                    aria-label="Rating 5 dari 5 bintang"
                  >
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="w-4 h-4 fill-[#BAE6FD] text-[#2563EB]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>

                <blockquote className="mt-5 text-[15px] sm:text-base text-[#0F172A]/85 leading-relaxed">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>

                <p className="mt-4 text-xs font-semibold text-[#2563EB]">
                  {item.resultTag}
                </p>
              </div>

              <figcaption className="pt-5 border-t border-[#2563EB]/12 flex items-center gap-3.5">
                <AvatarImage item={item} />
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#0F172A] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#0F172A]/65 truncate">
                    {item.role} · {item.company}
                  </p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
