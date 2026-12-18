import { Logo } from './Logo';

export interface InfoTopic {
  title: string;
  category: string;
  body: string;
}

interface FooterProps {
  onOpenInfo: (topic: InfoTopic) => void;
  onOpenContact: () => void;
}

const INFO_CONTENT: Record<string, InfoTopic> = {
  keamanan: {
    title: 'Keamanan Data & Enkripsi',
    category: 'Produk',
    body: 'Seluruh data transaksi di ScriptaFlow dilindungi enkripsi AES-256 saat tersimpan dan TLS 1.3 saat pengiriman. Infrastruktur kami menjalankan pencadangan otomatis harian serta audit akses berkala agar laporan keuangan perusahaan Anda tetap terjaga kerahasiaannya.',
  },
  pembaruan: {
    title: 'Pembaruan Sistem Terbaru',
    category: 'Produk',
    body: 'Rilis terbaru mencakup impor mutasi otomatis format CSV/XLSX dari berbagai bank utama di Indonesia, pengingat jatuh tempo tagihan ke email & WhatsApp, serta tampilan konsolidasi laporan multi-cabang yang lebih cepat.',
  },
  blog: {
    title: 'Blog Edukasi Keuangan Bisnis',
    category: 'Perusahaan',
    body: 'Pelajari panduan praktis pengelolaan arus kas UMKM, cara membaca rasio margin bersih, strategi memisahkan keuangan pribadi dan usaha, hingga persiapan dokumen laporan keuangan untuk pengajuan modal kerja.',
  },
  karier: {
    title: 'Karier di ScriptaFlow',
    category: 'Perusahaan',
    body: 'Kami membangun perangkat keuangan yang tenang, jernih, dan berdampak langsung bagi pelaku usaha di Indonesia. Kirim portofolio atau profil Anda melalui formulir kontak tim kami untuk posisi Product Engineering dan Customer Success.',
  },
  syarat: {
    title: 'Syarat & Ketentuan Layanan',
    category: 'Legal',
    body: 'Penggunaan layanan ScriptaFlow tunduk pada ketentuan kepemilikan penuh data oleh pengguna. Anda berhak mengekspor seluruh catatan keuangan dan laporan kapan pun selama masa langganan aktif maupun masa uji coba 14 hari.',
  },
  privasi: {
    title: 'Kebijakan Privasi',
    category: 'Legal',
    body: 'ScriptaFlow tidak pernah menjual, membagikan, atau memanfaatkan data keuangan bisnis Anda untuk kepentingan pihak ketiga. Informasi akun hanya digunakan untuk operasional layanan, keamanan akses, dan dukungan pelanggan.',
  },
  pengembalian: {
    title: 'Kebijakan Pengembalian Dana',
    category: 'Legal',
    body: 'Jika paket berbayar tahunan tidak sesuai dengan kebutuhan operasional usaha Anda dalam 14 hari pertama setelah pembayaran, Anda dapat mengajukan pengembalian dana penuh melalui tim dukungan kami.',
  },
};

export function Footer({ onOpenInfo, onOpenContact }: FooterProps) {
  return (
    <footer className="relative bg-[#081226] text-white pt-16 sm:pt-20 overflow-hidden">
      {/* Subtle cobalt/sky glow orbs behind deep navy glass footer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-[#2563EB]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-1/4 w-[420px] h-72 rounded-full bg-[#38BDF8]/15 blur-3xl"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Bagian Atas Footer — 4 Kolom Navigasi */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-14">
          {/* Kolom 1: Deskripsi & Media Sosial */}
          <div className="lg:col-span-4 space-y-4">
            <a href="#" className="inline-block" aria-label="Kura Flow-In Beranda">
              <Logo inverted />
            </a>
            <p className="text-sm text-white/70 leading-relaxed max-w-xs">
              Platform manajemen cashflow dan laporan keuangan real-time bagi UMKM,
              agensi, dan bisnis ritel untuk mengambil keputusan berbasis data.
            </p>
            <div className="flex items-center gap-3 pt-2">
              {[
                {
                  name: 'Instagram',
                  href: '#instagram',
                  icon: (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <rect x="2" y="2" width="20" height="20" rx="5" />
                      <circle cx="12" cy="12" r="4" />
                      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                    </svg>
                  ),
                },
                {
                  name: 'LinkedIn',
                  href: '#linkedin',
                  icon: (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
                      <rect x="2" y="9" width="4" height="12" />
                      <circle cx="4" cy="4" r="2" />
                    </svg>
                  ),
                },
                {
                  name: 'X',
                  href: '#x',
                  icon: (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M4 4l16 16M20 4L4 20" />
                    </svg>
                  ),
                },
                {
                  name: 'YouTube',
                  href: '#youtube',
                  icon: (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <rect x="2" y="5" width="20" height="14" rx="4" />
                      <polygon points="10,9 15,12 10,15" fill="currentColor" stroke="none" />
                    </svg>
                  ),
                },
              ].map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenContact();
                  }}
                  aria-label={`ScriptaFlow di ${social.name}`}
                  className="w-9 h-9 rounded-xl bg-white/5 backdrop-blur-md border border-white/15 inline-flex items-center justify-center text-white/75 hover:text-[#7DD3FC] hover:border-[#7DD3FC]/60 hover:bg-white/10 transition-all duration-150"
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Kolom 2: Produk */}
          <div className="lg:col-span-2 lg:col-start-6">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#7DD3FC]">
              Produk
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-white/75">
              <li>
                <a href="#fitur" className="hover:text-[#BAE6FD] transition-colors">
                  Fitur
                </a>
              </li>
              <li>
                <a href="#harga" className="hover:text-[#BAE6FD] transition-colors">
                  Harga
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo(INFO_CONTENT.keamanan)}
                  className="hover:text-[#BAE6FD] transition-colors text-left"
                >
                  Keamanan Data
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo(INFO_CONTENT.pembaruan)}
                  className="hover:text-[#BAE6FD] transition-colors text-left"
                >
                  Pembaruan Sistem
                </button>
              </li>
            </ul>
          </div>

          {/* Kolom 3: Perusahaan */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#7DD3FC]">
              Perusahaan
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-white/75">
              <li>
                <a href="#tentang" className="hover:text-[#BAE6FD] transition-colors">
                  Tentang Kami
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo(INFO_CONTENT.blog)}
                  className="hover:text-[#BAE6FD] transition-colors text-left"
                >
                  Blog Edukasi Keuangan
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo(INFO_CONTENT.karier)}
                  className="hover:text-[#BAE6FD] transition-colors text-left"
                >
                  Karier
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenContact}
                  className="hover:text-[#BAE6FD] transition-colors text-left"
                >
                  Kontak
                </button>
              </li>
            </ul>
          </div>

          {/* Kolom 4: Legal */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#7DD3FC]">
              Legal
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-white/75">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo(INFO_CONTENT.syarat)}
                  className="hover:text-[#BAE6FD] transition-colors text-left"
                >
                  Syarat &amp; Ketentuan
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo(INFO_CONTENT.privasi)}
                  className="hover:text-[#BAE6FD] transition-colors text-left"
                >
                  Kebijakan Privasi
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo(INFO_CONTENT.pengembalian)}
                  className="hover:text-[#BAE6FD] transition-colors text-left"
                >
                  Kebijakan Pengembalian Dana
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bagian Tengah: Garis pemisah tipis + Hak cipta */}
        <div className="border-t border-white/10 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-white/60">
          <p>&copy; 2026 ScriptaFlow. Seluruh hak cipta dilindungi.</p>
          <p>Jakarta, Indonesia · Manajemen Cashflow Modern</p>
        </div>
      </div>

      {/* Bagian Bawah: Giant Edge-to-Edge Display Typography */}
      <div
        aria-hidden="true"
        className="relative z-10 w-full pt-2 sm:pt-4 select-none pointer-events-none leading-none overflow-hidden"
      >
        <svg
          viewBox="0 0 1440 215"
          className="w-full h-auto block translate-y-[12%]"
          preserveAspectRatio="xMidYMin meet"
        >
          <defs>
            <linearGradient
              id="scriptaflow-giant-blue-gradient"
              x1="0%"
              y1="50%"
              x2="100%"
              y2="50%"
            >
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.9" />
              <stop offset="52%" stopColor="#38BDF8" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.9" />
            </linearGradient>
          </defs>
          <text
            x="50%"
            y="198"
            textAnchor="middle"
            fill="url(#scriptaflow-giant-blue-gradient)"
            fontFamily="Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
            fontWeight="800"
            fontSize="248"
            letterSpacing="-9"
            textLength="1416"
            lengthAdjust="spacingAndGlyphs"
          >
            ScriptaFlow
          </text>
        </svg>
      </div>
    </footer>
  );
}
