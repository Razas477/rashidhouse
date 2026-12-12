import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight } from 'lucide-react';
import type { AppRoute } from '../types';
import { apiFetch } from '../lib/api';
import { handleLinkClick, routeToPath } from '../lib/routing';
import { subscribeNewsletterInFirestore } from '../lib/firebaseStore';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  navigate: (route: AppRoute) => void;
  settings: Record<string, string>;
  firebaseUser?: User | null;
}

export function Footer({ navigate, settings, firebaseUser }: FooterProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const displayEmail =
    settings.contact_email && !settings.contact_email.includes('.example')
      ? settings.contact_email
      : 'concierge@houseofrashid.shop';

  const displayPhone =
    settings.contact_phone && !settings.contact_phone.toLowerCase().includes('set store')
      ? settings.contact_phone
      : '';

  const socialLinks = [
    { label: 'Instagram', url: settings.social_instagram },
    { label: 'Facebook', url: settings.social_facebook },
    { label: 'TikTok', url: settings.social_tiktok },
  ].filter((s) => Boolean(s.url && s.url.startsWith('https://')));

  async function handleSubscribe(e: FormEvent) {
    e.preventDefault();
    setStatus('');
    setSubmitting(true);
    try {
      if (firebaseUser && firebaseUser.emailVerified) {
        await subscribeNewsletterInFirestore(firebaseUser.uid, email);
        setStatus('Subscribed to House of Rashid dispatches.');
      } else {
        const res = await apiFetch<{ message: string }>('/api/newsletter', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setStatus(res.message);
      }
      setEmail('');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Subscription failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <footer className="relative bg-[#0B0B0B] text-[#F7F0E6] border-t border-[#C49A59]/25">
      {/* Subtle Top Gold Hairline Accent */}
      <div
        aria-hidden="true"
        className="h-px w-full bg-gradient-to-r from-transparent via-[#C49A59]/55 to-transparent"
      />

      <div className="max-w-[1360px] mx-auto px-5 sm:px-6 lg:px-8 py-14 sm:py-16 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-10 md:gap-8 lg:gap-10">
        {/* Column 1: Maison Identity */}
        <div className="sm:col-span-2 md:col-span-4 space-y-5">
          <a
            href={routeToPath({ page: 'home' })}
            onClick={(e) => handleLinkClick(e, { page: 'home' }, navigate)}
            className="inline-block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C49A59]"
          >
            <BrandLogo
              size="md"
              subtitle="Luxury Lifestyle Atelier"
              titleClassName="font-serif tracking-[0.2em]"
            />
          </a>

          <p className="text-sm text-[#F7F0E6]/72 leading-relaxed max-w-sm">
            Fine extrait fragrances, precision timepieces, and artisan leather goods curated for discerning patrons across Pakistan.
          </p>

          <div className="pt-1 space-y-1.5 text-xs text-[#F7F0E6]/65">
            <a
              href={`mailto:${displayEmail}`}
              className="block text-[#C49A59] hover:text-[#DFBA7C] transition-colors w-fit"
            >
              {displayEmail}
            </a>
            {displayPhone && <p className="tabular-nums">{displayPhone}</p>}
            {socialLinks.length > 0 && (
              <div className="flex items-center gap-3 pt-1 text-[#F7F0E6]/60">
                {socialLinks.map((s, idx) => (
                  <span key={s.label} className="inline-flex items-center gap-3">
                    {idx > 0 && <span aria-hidden="true" className="text-[#C49A59]/40">·</span>}
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#C49A59] transition-colors"
                    >
                      {s.label}
                    </a>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Column 2: Collections */}
        <div className="md:col-span-2">
          <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C49A59] mb-5">
            Collections
          </h3>
          <ul className="space-y-3 text-sm text-[#F7F0E6]/78">
            <li>
              <a
                href={routeToPath({ page: 'home' })}
                onClick={(e) => handleLinkClick(e, { page: 'home' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                Home
              </a>
            </li>
            <li>
              <a
                href={routeToPath({ page: 'perfumes' })}
                onClick={(e) => handleLinkClick(e, { page: 'perfumes' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                Perfumes
              </a>
            </li>
            <li>
              <a
                href={routeToPath({ page: 'watches' })}
                onClick={(e) => handleLinkClick(e, { page: 'watches' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                Watches
              </a>
            </li>
            <li>
              <a
                href={routeToPath({ page: 'bags' })}
                onClick={(e) => handleLinkClick(e, { page: 'bags' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                Bags
              </a>
            </li>
            <li>
              <a
                href={routeToPath({ page: 'decor' })}
                onClick={(e) => handleLinkClick(e, { page: 'decor' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                Decor
              </a>
            </li>
            <li>
              <a
                href={routeToPath({ page: 'about' })}
                onClick={(e) => handleLinkClick(e, { page: 'about' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                About Us
              </a>
            </li>
          </ul>
        </div>

        {/* Column 3: Customer Care */}
        <div className="md:col-span-2">
          <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C49A59] mb-5">
            Customer Care
          </h3>
          <ul className="space-y-3 text-sm text-[#F7F0E6]/78">
            <li>
              <a
                href={routeToPath({ page: 'track' })}
                onClick={(e) => handleLinkClick(e, { page: 'track' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                Track Order
              </a>
            </li>
            <li>
              <a
                href={routeToPath({ page: 'contact' })}
                onClick={(e) => handleLinkClick(e, { page: 'contact' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                Contact Concierge
              </a>
            </li>
            <li>
              <a
                href={routeToPath({ page: 'cart' })}
                onClick={(e) => handleLinkClick(e, { page: 'cart' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                Shopping Bag
              </a>
            </li>
            <li>
              <a
                href={routeToPath({ page: 'account' })}
                onClick={(e) => handleLinkClick(e, { page: 'account' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                My Account
              </a>
            </li>
            <li>
              <a
                href={routeToPath({ page: 'sitemap' })}
                onClick={(e) => handleLinkClick(e, { page: 'sitemap' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                HTML Sitemap
              </a>
            </li>
            <li>
              <a
                href={routeToPath({ page: 'admin' })}
                onClick={(e) => handleLinkClick(e, { page: 'admin' }, navigate)}
                className="hover:text-[#DFBA7C] transition-colors inline-block"
              >
                Admin Portal
              </a>
            </li>
          </ul>
        </div>

        {/* Column 4: Private Dispatch Newsletter */}
        <div className="sm:col-span-2 md:col-span-4 space-y-4">
          <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C49A59]">
            Stay Connected
          </h3>
          <p className="text-sm text-[#F7F0E6]/72 leading-relaxed">
            Receive private invitations to new fragrance releases and limited watch editions.
          </p>
          <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              aria-label="Email address for private newsletter"
              className="min-w-0 flex-1 bg-[#161210] border border-[#C49A59]/30 px-3.5 py-2.5 text-sm text-[#F7F0E6] placeholder:text-[#F7F0E6]/45 focus:outline-none focus:border-[#C49A59] transition-colors"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-[0.18em] hover:bg-[#DFBA7C] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <span>{submitting ? 'Joining...' : 'Subscribe'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
          {status && <p className="text-xs text-[#DFBA7C]">{status}</p>}
        </div>
      </div>

      {/* Bottom Legal & Fulfillment Bar */}
      <div className="border-t border-[#C49A59]/15">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#F7F0E6]/55">
          <p>© {new Date().getFullYear()} House of Rashid. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4 tracking-wide">
            <span>Cash on Delivery · Nationwide Courier · 7-Day Returns</span>
            <a href="/sitemap.xml" className="text-[#C49A59]/80 hover:text-[#DFBA7C] underline">
              XML Sitemap
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
