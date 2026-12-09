import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import type { AppRoute } from '../types';
import { apiFetch } from '../lib/api';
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

  async function handleSubscribe(e: FormEvent) {
    e.preventDefault();
    setStatus('');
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
    }
  }

  return (
    <footer className="bg-[#130D0A] text-[#F7F0E6] border-t border-[#C49A59]/25">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <BrandLogo
            size="md"
            subtitle="Luxury Lifestyle Atelier"
            titleClassName="bg-[#0b0b0b] font-['Arial',sans-serif] !font-bold"
          />
          <p className="text-sm text-[#F7F0E6]/70 leading-relaxed max-w-xs">
            Fine extrait fragrances, precision timepieces, and artisan leather goods curated for discerning patrons across Pakistan.
          </p>
          <p className="text-xs text-[#C49A59]/80">
            {settings.contact_email || 'concierge@houseofrashid.example'}
          </p>
        </div>

        <div>
          <h3 className="font-serif text-sm font-semibold uppercase tracking-[0.16em] text-[#C49A59] mb-4">
            Collections
          </h3>
          <ul className="space-y-2.5 text-sm text-[#F7F0E6]/80">
            <li>
              <button type="button" onClick={() => navigate({ page: 'home' })} className="hover:text-[#C49A59]">
                Home
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'perfumes' })} className="hover:text-[#C49A59]">
                Perfumes
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'watches' })} className="hover:text-[#C49A59]">
                Watches
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'bags' })} className="hover:text-[#C49A59]">
                Bags
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'about' })} className="hover:text-[#C49A59]">
                About Us
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-serif text-sm font-semibold uppercase tracking-[0.16em] text-[#C49A59] mb-4">
            Customer Care
          </h3>
          <ul className="space-y-2.5 text-sm text-[#F7F0E6]/80">
            <li>
              <button type="button" onClick={() => navigate({ page: 'track' })} className="hover:text-[#C49A59]">
                Track Order
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'contact' })} className="hover:text-[#C49A59]">
                Contact Concierge
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'cart' })} className="hover:text-[#C49A59]">
                Shopping Bag
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'account' })} className="hover:text-[#C49A59]">
                My Account
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'admin' })} className="hover:text-[#C49A59]">
                Admin Portal
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-serif text-sm font-semibold uppercase tracking-[0.16em] text-[#C49A59] mb-4">
            Stay Connected
          </h3>
          <p className="text-sm text-[#F7F0E6]/70 mb-4">
            Receive private invitations to new fragrance releases and limited watch editions.
          </p>
          <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              className="flex-1 bg-[#1D1511] border border-[#C49A59]/30 px-3.5 py-2.5 text-sm text-[#F7F0E6] placeholder:text-[#F7F0E6]/45 focus:outline-none focus:border-[#C49A59]"
            />
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#C49A59] text-[#130D0A] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFBA7C] transition-colors whitespace-nowrap"
            >
              Subscribe
            </button>
          </form>
          {status && <p className="mt-2 text-xs text-[#C49A59]">{status}</p>}
        </div>
      </div>

      <div className="border-t border-[#C49A59]/15 py-5 px-4 sm:px-6 lg:px-8 max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#F7F0E6]/55">
        <p>© {new Date().getFullYear()} House of Rashid. All rights reserved.</p>
        <p>Cash on Delivery · Nationwide Courier · 7-Day Returns</p>
      </div>
    </footer>
  );
}
