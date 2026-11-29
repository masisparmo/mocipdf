import { useEffect } from 'react';
import { ShieldCheck, Sparkles, X } from 'lucide-react';

interface AboutSeoModalProps {
  open: boolean;
  onClose: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'Apa itu MociPDF?',
    a: 'MociPDF adalah aplikasi editor PDF gratis (free) buatan ISPARMO yang murni berjalan di browser. MociPDF memudahkan Anda menambahkan teks, coretan pena, stabilo, dan catatan pada dokumen PDF menggunakan mouse, layar sentuh, atau pen tablet.',
  },
  {
    q: 'Apakah data PDF saya aman saat diedit di MociPDF?',
    a: 'Ya, data aman 100%. MociPDF murni berjalan di browser Anda (client-side) menggunakan pemrosesan PDF lokal sehingga file PDF dan catatan Anda tidak pernah diunggah ke server eksternal mana pun.',
  },
  {
    q: 'Apakah aplikasi editor PDF MociPDF benar-benar gratis?',
    a: 'Ya, MociPDF sepenuhnya gratis (free) tanpa biaya langganan, tanpa login, dan tanpa watermark pada file PDF atau gambar PNG yang disimpan.',
  },
  {
    q: 'Fitur apa saja yang bisa dilakukan di MociPDF?',
    a: 'Anda dapat membuka dokumen PDF multi-halaman, menambahkan teks yang bisa dipindahkan dan diubah ukurannya, membuat coretan bebas dengan pena, menandai teks dengan stabilo, menghapus coretan, mengaktifkan mode khusus pen tablet, mencetak halaman, serta menyimpan hasil edit sebagai PDF atau PNG.',
  },
  {
    q: 'Siapa pembuat aplikasi MociPDF?',
    a: 'MociPDF adalah aplikasi editor PDF gratis buatan ISPARMO yang dirancang ringan, ramah privasi, dan nyaman dipakai di desktop maupun tablet.',
  },
] as const;

const HOWTO_STEPS = [
  'Klik tombol Buka PDF atau seret file PDF langsung ke area kerja — file diproses lokal di browser sehingga data aman.',
  'Pilih alat Pena (P) untuk coretan, Stabilo (H) untuk menyorot, atau Teks (T) untuk menambahkan catatan tertulis.',
  'Atur warna dan ketebalan goresan. Teks yang sudah dibuat bisa diklik ulang untuk diedit atau diseret untuk dipindahkan.',
  'Klik Simpan PDF untuk mengunduh semua halaman hasil edit, pilih PNG untuk halaman aktif, atau Print untuk mencetak.',
] as const;

export function AboutSeoModal({ open, onClose }: AboutSeoModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-mocipdf-title"
      onClick={onClose}
      className="no-print fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50"
    >
      <article
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 id="about-mocipdf-title" className="text-lg font-extrabold text-slate-900">
              Tentang MociPDF — Aplikasi Editor PDF Gratis
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Gratis (Free) · Data Aman · Murni Berjalan di Browser · Buatan ISPARMO
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 text-sm text-slate-700 leading-relaxed">
          <section aria-labelledby="about-summary-heading">
            <h3 id="about-summary-heading" className="sr-only">
              Ringkasan Aplikasi Editor PDF MociPDF
            </h3>
            <p>
              <strong className="text-slate-900">MociPDF</strong> adalah{' '}
              <strong className="text-slate-900">aplikasi editor PDF gratis (free)</strong> buatan{' '}
              <strong className="text-slate-900">ISPARMO</strong> yang{' '}
              <strong className="text-slate-900">murni berjalan di browser</strong> sehingga{' '}
              <strong className="text-slate-900">data aman</strong> tanpa pernah diunggah ke server.
              Dirancang khusus untuk{' '}
              <strong className="text-slate-900">
                menambahkan teks, coretan, stabilo, dan catatan
              </strong>{' '}
              pada dokumen PDF menggunakan mouse maupun tablet.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2 font-bold text-slate-900 mb-1">
                  <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>Data Aman 100% Lokal</span>
                </div>
                <p className="text-xs text-slate-600">
                  Seluruh proses buka, coret, tambah teks, dan simpan PDF murni berjalan di browser
                  Anda tanpa upload ke server mana pun.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2 font-bold text-slate-900 mb-1">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Gratis Tanpa Watermark</span>
                </div>
                <p className="text-xs text-slate-600">
                  Bebas digunakan (free) tanpa login, mendukung mouse, jari, serta stylus pen tablet
                  dengan mode palm rejection.
                </p>
              </div>
            </div>
          </section>

          <section aria-labelledby="howto-heading" className="pt-4 border-t border-slate-200">
            <h3 id="howto-heading" className="text-sm font-bold text-slate-900 mb-2.5">
              Cara Menambahkan Teks, Coretan, dan Catatan pada PDF
            </h3>
            <ol className="space-y-2 list-decimal list-inside text-xs sm:text-sm text-slate-600">
              {HOWTO_STEPS.map((step, index) => (
                <li key={index} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="faq-heading" className="pt-4 border-t border-slate-200">
            <h3 id="faq-heading" className="text-sm font-bold text-slate-900 mb-3">
              Pertanyaan yang Sering Diajukan (FAQ)
            </h3>
            <dl className="space-y-3.5">
              {FAQ_ITEMS.map((item) => (
                <div key={item.q}>
                  <dt className="font-bold text-slate-900 text-xs sm:text-sm">{item.q}</dt>
                  <dd className="text-xs sm:text-sm text-slate-600 mt-1">{item.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500">
            MociPDF — Editor PDF Gratis · Buatan <strong className="text-slate-800">ISPARMO</strong>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Mulai Mengedit
          </button>
        </div>
      </article>
    </div>
  );
}
