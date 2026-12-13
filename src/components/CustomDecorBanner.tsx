import { useState } from 'react';
import { MessageCircle, Sparkles } from 'lucide-react';
import { buildWhatsAppOrderUrl, formatWhatsAppDisplay } from '../lib/whatsapp';

interface CustomDecorBannerProps {
  contactWhatsapp?: string;
  compact?: boolean;
}

const CUSTOM_PRESETS = [
  'Custom Islamic Wall Art (1 × 2 ft Round)',
  'Custom Signboard (1 × 2 ft / 2 × 3 ft)',
  'Custom 3D Acrylic Clock',
  'Custom Business Name / Logo',
] as const;

export function CustomDecorBanner({ contactWhatsapp, compact = false }: CustomDecorBannerProps) {
  const [selectedPreset, setSelectedPreset] = useState<string>(CUSTOM_PRESETS[0]);
  const [customNotes, setCustomNotes] = useState('');

  const displayPhone = formatWhatsAppDisplay(contactWhatsapp);
  const messageLines = [
    'Assalam-o-Alaikum House of Rashid,',
    `I would like to order a custom 3D acrylic design: ${selectedPreset}.`,
    customNotes.trim()
      ? `Custom details (design / wording / size): ${customNotes.trim()}`
      : 'Please share available options, sizes, and pricing.',
  ];
  const whatsappUrl = buildWhatsAppOrderUrl(contactWhatsapp, messageLines.join('\n'));

  return (
    <section
      aria-label="Custom 3D Acrylic Order via WhatsApp"
      className={`bg-[#130D0A] text-[#F7F0E6] border border-[#C49A59]/35 ${
        compact ? 'p-6 sm:p-8' : 'p-6 sm:p-10'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 lg:gap-10">
        <div className="space-y-3 flex-1">
          <div className="inline-flex items-center gap-2 text-[11px] sm:text-xs tracking-[0.2em] uppercase text-[#C49A59]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Custom Order · Made To Your Specification</span>
          </div>

          <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F7F0E6]">
            Want Any Custom Design, Calligraphy, Business Name or Size?
          </h3>

          <p className="text-xs sm:text-sm text-[#F7F0E6]/80 leading-relaxed max-w-2xl">
            Round Wall Art &amp; Clocks: 1 × 2 ft · Signboards: 1 × 2 ft &amp; 2 × 3 ft · Custom Quranic verses, home/office names, brand logos, gold or silver mirror finishes, and tailored dimensions crafted to order.
          </p>

          <div className="pt-1 flex flex-wrap gap-2">
            {CUSTOM_PRESETS.map((preset) => {
              const active = selectedPreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSelectedPreset(preset)}
                  className={`px-3 py-1.5 text-[11px] sm:text-xs font-medium tracking-wide border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C49A59] text-[#130D0A] border-[#C49A59]'
                      : 'bg-[#1E1410] text-[#F7F0E6]/85 border-[#C49A59]/30 hover:border-[#C49A59]'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        <div className="w-full lg:w-[360px] shrink-0 space-y-3 bg-[#1B120E] border border-[#C49A59]/25 p-4 sm:p-5">
          <label htmlFor={compact ? 'custom-decor-note-home' : 'custom-decor-note-page'} className="block text-[11px] uppercase tracking-[0.16em] text-[#DFBA7C]">
            Describe Your Custom Piece (Optional)
          </label>
          <input
            id={compact ? 'custom-decor-note-home' : 'custom-decor-note-page'}
            type="text"
            value={customNotes}
            onChange={(e) => setCustomNotes(e.target.value)}
            placeholder="e.g., Family name, Ayat, shop logo, or size..."
            className="w-full bg-[#130D0A] border border-[#C49A59]/30 px-3 py-2.5 text-xs sm:text-sm text-[#F7F0E6] placeholder:text-[#F7F0E6]/40 focus:outline-none focus:border-[#C49A59]"
          />

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[46px] px-5 py-3 bg-[#C49A59] text-[#130D0A] hover:bg-[#DFBA7C] text-xs font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Custom Order on WhatsApp</span>
          </a>

          <p className="text-[11px] text-[#F7F0E6]/70 text-center tabular-nums">
            Call / WhatsApp: {displayPhone} · Nationwide Delivery
          </p>
        </div>
      </div>
    </section>
  );
}
