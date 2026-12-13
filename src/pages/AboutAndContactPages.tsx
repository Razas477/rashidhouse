import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { Phone, Mail, MapPin, MessageCircle } from 'lucide-react';
import type { AppRoute } from '../types';
import { apiFetch } from '../lib/api';
import { handleLinkClick, routeToPath } from '../lib/routing';
import { submitContactToFirestore } from '../lib/firebaseStore';
import { buildWhatsAppOrderUrl, formatWhatsAppDisplay } from '../lib/whatsapp';

export function AboutPage({ navigate }: { navigate: (route: AppRoute) => void }) {
  return (
    <div>
      <section className="relative bg-[#130D0A] text-[#F7F0E6] py-20 overflow-hidden">
        <img
          src="/assets/images/showcase-about.jpg"
          alt="House of Rashid Boutique"
          fetchPriority="high"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="relative z-10 max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 max-w-3xl space-y-4">
          <p className="text-xs tracking-[0.22em] uppercase text-[#C49A59]">
            About House of Rashid
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold">
            More Than a Store — A Lifestyle
          </h1>
          <p className="text-base text-[#F7F0E6]/85 leading-relaxed">
            Born with a devotion to fine perfumery, precision horology, and heirloom leathercraft, House of Rashid brings timeless elegance to patrons across Pakistan.
          </p>
        </div>
      </section>

      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 md:grid-cols-3 gap-8">
        {[
          {
            title: '01. Our Story & Philosophy',
            body: 'We believe true luxury whispers through craft: concentrated extrait oils aged in small batches, sapphire-protected watch dials, and full-grain hides stitched for decades of wear.',
          },
          {
            title: '02. Uncompromising Quality',
            body: 'Every bottle, timepiece, and satchel undergoes multi-point inspection prior to dispatch so that what arrives at your doorstep reflects international maison standards.',
          },
          {
            title: '03. Patron Commitment',
            body: 'With complimentary nationwide delivery, Cash on Delivery, and transparent 7-day returns, our concierge stands behind every single creation.',
          },
        ].map((card) => (
          <div key={card.title} className="bg-white border border-[#130D0A]/10 p-8 space-y-3">
            <h2 className="font-serif text-xl font-semibold text-[#4A1019]">{card.title}</h2>
            <p className="text-sm text-[#130D0A]/75 leading-relaxed">{card.body}</p>
          </div>
        ))}
      </section>

      <section className="bg-[#130D0A] text-[#F7F0E6] py-14">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-3 gap-8 text-center">
          <div>
            <p className="font-serif text-4xl font-semibold text-[#C49A59] tabular-nums">10,000+</p>
            <p className="text-xs uppercase tracking-[0.18em] mt-2 text-[#F7F0E6]/75">
              Patrons Served Nationwide
            </p>
          </div>
          <div>
            <p className="font-serif text-4xl font-semibold text-[#C49A59] tabular-nums">5+ Years</p>
            <p className="text-xs uppercase tracking-[0.18em] mt-2 text-[#F7F0E6]/75">
              Curating Signature Luxury
            </p>
          </div>
          <div>
            <p className="font-serif text-4xl font-semibold text-[#C49A59] tabular-nums">100%</p>
            <p className="text-xs uppercase tracking-[0.18em] mt-2 text-[#F7F0E6]/75">
              Quality &amp; Dispatch Assurance
            </p>
          </div>
        </div>
        <div className="mt-10 text-center">
          <a
            href={routeToPath({ page: 'perfumes' })}
            onClick={(e) => handleLinkClick(e, { page: 'perfumes' }, navigate)}
            className="inline-block px-7 py-3 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C]"
          >
            Explore the Collection
          </a>
        </div>
      </section>
    </div>
  );
}

export function ContactPage({
  settings,
  firebaseUser,
}: {
  settings: Record<string, string>;
  firebaseUser?: User | null;
}) {
  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('');
    setError('');
    try {
      if (firebaseUser && firebaseUser.emailVerified) {
        await submitContactToFirestore({
          uid: firebaseUser.uid,
          full_name: fullName,
          email,
          phone,
          subject,
          message,
        });
        setStatus('Your inquiry has been received by our concierge team.');
      } else {
        const res = await apiFetch<{ message: string }>('/api/contact', {
          method: 'POST',
          body: JSON.stringify({ full_name: fullName, email, phone, subject, message }),
        });
        setStatus(res.message);
      }
      setFullName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    }
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#4A1019] mb-2">
              Private Concierge
            </p>
            <h1 className="font-serif text-4xl font-semibold">Contact Us</h1>
            <p className="text-sm text-[#130D0A]/70 mt-3 leading-relaxed">
              Reach our Lahore studio team for fragrance consultations, gift hampers, or order inquiries. Contact details below can be updated anytime from the Admin Settings panel.
            </p>
          </div>

          <div className="bg-white border border-[#130D0A]/10 p-6 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#4A1019] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs uppercase tracking-wider text-[#130D0A]/55">Telephone</p>
                <p className="font-medium">{settings.contact_phone}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MessageCircle className="w-4 h-4 text-[#4A1019] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs uppercase tracking-wider text-[#130D0A]/55">WhatsApp</p>
                <a
                  href={buildWhatsAppOrderUrl(
                    settings.contact_whatsapp,
                    'Assalam-o-Alaikum House of Rashid, I have an inquiry.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#4A1019] hover:underline tabular-nums"
                >
                  {formatWhatsAppDisplay(settings.contact_whatsapp)}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#4A1019] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs uppercase tracking-wider text-[#130D0A]/55">Email</p>
                <p className="font-medium">
                  {settings.contact_email && !settings.contact_email.includes('.example')
                    ? settings.contact_email
                    : 'concierge@houseofrashid.shop'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#4A1019] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs uppercase tracking-wider text-[#130D0A]/55">Atelier Address</p>
                <p className="font-medium">{settings.contact_address}</p>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white border border-[#130D0A]/10 p-8 space-y-4">
          <h2 className="font-serif text-2xl font-semibold">Send a Message</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name *"
              className="border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address *"
              className="border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone Number"
              className="border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject *"
              className="border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <textarea
            required
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your inquiry..."
            className="w-full border border-[#130D0A]/20 px-3.5 py-2.5 text-sm"
          />
          {status && <p className="text-xs text-[#4A1019] font-medium">{status}</p>}
          {error && <p className="text-xs text-red-700 font-medium">{error}</p>}
          <button
            type="submit"
            className="px-7 py-3 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11]"
          >
            Send Message
          </button>
        </form>
      </div>
    </div>
  );
}
