import type { Metadata } from 'next';
import Link from 'next/link';
import ShareCard from '@/components/ShareCard';
import {
  SHARE_PARAM,
  decodeSharePayload,
  summarizeSharePayload,
  formatShareValidTime,
} from '@/lib/forecast-share/codec';

interface SharePageProps {
  searchParams?: Record<string, string | string[] | undefined>;
}

function getD(searchParams: SharePageProps['searchParams']): string | null {
  const raw = searchParams?.[SHARE_PARAM];
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) return raw[0] ?? null;
  return null;
}

export async function generateMetadata({ searchParams }: SharePageProps): Promise<Metadata> {
  const payload = decodeSharePayload(getD(searchParams));
  const d = getD(searchParams);

  if (!payload) {
    return {
      title: 'Shared Forecast - Barotropic',
      description: 'This shared forecast link is invalid or incomplete.',
      robots: { index: false, follow: false },
    };
  }

  const title = `${payload.locationName} forecast - Barotropic`;
  const description = `${formatShareValidTime(payload.validStart)}. ${summarizeSharePayload(payload)}. Unofficial forecast shared from Barotropic.`;
  const ogImage = d ? `/share/og?${SHARE_PARAM}=${encodeURIComponent(d)}` : '/share/og';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      images: [
        { url: ogImage, width: 1200, height: 630, alt: `Forecast for ${payload.locationName}` },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export default function SharePage({ searchParams }: SharePageProps) {
  const payload = decodeSharePayload(getD(searchParams));

  if (!payload) {
    return (
      <main className="share-page">
        <article className="share-card" aria-label="Invalid shared forecast">
          <div
            className="share-unofficial-banner"
            role="note"
            aria-label="Unofficial forecast notice"
          >
            <p className="share-unofficial-label">
              <span className="share-unofficial-pill">Unofficial</span>
              Unofficial forecast — not an official NWS or NHC product.
            </p>
            <p className="share-unofficial-links">
              Official sources:{' '}
              <a href="https://www.weather.gov/" target="_blank" rel="noopener noreferrer">
                NWS
              </a>
              <span aria-hidden="true"> · </span>
              <a href="https://www.nhc.noaa.gov/" target="_blank" rel="noopener noreferrer">
                NHC
              </a>
            </p>
          </div>
          <header className="share-header">
            <p className="share-eyebrow">Shared forecast</p>
            <h1 className="share-title">Share link unavailable</h1>
          </header>
          <p className="share-reasoning">
            This share link is invalid or incomplete. Ask the sender for a new link, or create a
            forecast in Barotropic.
          </p>
          <p style={{ marginTop: 16 }}>
            <Link href="/forecasts/new" className="share-link-button">
              Create a forecast
            </Link>
          </p>
        </article>
      </main>
    );
  }

  // Server-rendered page: payload is reconstructed from URL only (no DB/backend).
  return <ShareCard payload={payload} />;
}
