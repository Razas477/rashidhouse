const DEFAULT_WHATSAPP_DIGITS = '923004105863';
export const DEFAULT_WHATSAPP_DISPLAY = '+92 300 4105863';

export function normalizeWhatsAppDigits(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits || digits.length < 10) {
    return DEFAULT_WHATSAPP_DIGITS;
  }
  if (digits.startsWith('03') && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  if (digits.startsWith('3') && digits.length === 10) {
    return `92${digits}`;
  }
  if (digits.startsWith('923') && digits.length >= 12) {
    return digits;
  }
  return digits;
}

export function formatWhatsAppDisplay(raw?: string): string {
  const digits = normalizeWhatsAppDigits(raw);
  if (digits.startsWith('92') && digits.length === 12) {
    return `+92 ${digits.slice(2, 5)} ${digits.slice(5)}`;
  }
  return raw?.trim() || DEFAULT_WHATSAPP_DISPLAY;
}

export function buildWhatsAppOrderUrl(whatsappSetting: string | undefined, message: string): string {
  const digits = normalizeWhatsAppDigits(whatsappSetting);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
