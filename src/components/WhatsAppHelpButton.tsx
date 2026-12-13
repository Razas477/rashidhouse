import { buildWhatsAppOrderUrl, formatWhatsAppDisplay } from '../lib/whatsapp';

interface WhatsAppHelpButtonProps {
  contactWhatsapp?: string;
  productContext?: { name: string; sku: string } | null;
}

export function WhatsAppHelpButton({ contactWhatsapp, productContext }: WhatsAppHelpButtonProps) {
  const displayNumber = formatWhatsAppDisplay(contactWhatsapp);
  const message = productContext
    ? `Assalam-o-Alaikum House of Rashid, I need help regarding "${productContext.name}" (SKU: ${productContext.sku}).`
    : 'Assalam-o-Alaikum House of Rashid, I need help with a product or order inquiry.';

  const href = buildWhatsAppOrderUrl(contactWhatsapp, message);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`WhatsApp Help (${displayNumber})`}
      title={`Chat on WhatsApp (${displayNumber})`}
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 inline-flex items-center justify-center sm:justify-start gap-2.5 w-13 h-13 sm:w-auto sm:h-12 sm:pl-3.5 sm:pr-4 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white shadow-[0_10px_28px_-6px_rgba(19,13,10,0.45)] transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#130D0A] focus-visible:ring-offset-2"
    >
      <svg
        viewBox="0 0 32 32"
        width="26"
        height="26"
        fill="currentColor"
        aria-hidden="true"
        className="w-6 h-6 sm:w-6 sm:h-6 shrink-0"
      >
        <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16c0 2.345.612 4.633 1.773 6.647L2.56 29.52l7.04-1.847A13.28 13.28 0 0 0 16.004 29.333c7.364 0 13.333-5.972 13.333-13.333 0-7.361-5.97-13.333-13.333-13.333Zm7.775 18.895c-.324.913-1.894 1.747-2.613 1.855-.694.104-1.573.148-2.54-.16-.587-.187-1.34-.436-2.307-.853-4.06-1.753-6.712-5.844-6.915-6.114-.202-.27-1.653-2.2-1.653-4.196s1.044-2.977 1.415-3.383c.371-.406.81-.508 1.08-.508.27 0 .54.003.776.014.249.012.583-.095.912.696.337.811 1.147 2.797 1.248 3.001.101.203.168.44.034.71-.135.27-.202.44-.405.676-.203.237-.426.529-.608.71-.202.203-.413.423-.177.828.236.406 1.05 1.733 2.256 2.808 1.549 1.381 2.855 1.809 3.26 2.012.405.203.641.169.878-.101.236-.27 1.013-1.183 1.283-1.589.27-.405.54-.338.912-.202.371.135 2.362 1.114 2.767 1.317.405.203.675.304.776.473.101.169.101.979-.223 1.892Z" />
      </svg>
      <span className="hidden sm:inline text-xs font-semibold tracking-wide whitespace-nowrap shrink-0">
        WhatsApp Help
      </span>
    </a>
  );
}
