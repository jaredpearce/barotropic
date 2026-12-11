import { ImageResponse } from 'next/og';
import { decodeSharePayload, formatShareValidTime, summarizeSharePayload, SHARE_PARAM } from '@/lib/forecast-share/codec';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const payload = decodeSharePayload(searchParams.get(SHARE_PARAM));

  const title = payload?.locationName || 'Barotropic forecast';
  const subtitle = payload
    ? `${formatShareValidTime(payload.validStart)}`
    : 'Shared forecast link unavailable';
  const summary = payload ? summarizeSharePayload(payload) : 'Open the link to view forecast details.';
  const reasoning = payload?.reasoning?.trim() ? payload.reasoning.trim().slice(0, 140) : 'No reasoning provided.';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #0b2742 0%, #13406a 55%, #1a5a8a 100%)',
          color: 'white',
          padding: '48px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 34, fontWeight: 700 }}>Barotropic</div>
          <div
            style={{
              display: 'flex',
              fontSize: 24,
              fontWeight: 700,
              background: '#f59e0b',
              color: '#1f2937',
              padding: '10px 18px',
              borderRadius: 999,
            }}
          >
            Unofficial forecast
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1 }}>{title}</div>
          <div style={{ fontSize: 30, color: '#dbeafe' }}>{subtitle}</div>
          <div style={{ fontSize: 34, color: '#f8fafc' }}>{summary}</div>
          <div style={{ fontSize: 24, color: '#bfdbfe' }}>{reasoning}</div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 24, color: '#dbeafe' }}>
          <div>Not an official NWS/NHC product</div>
          <div>Official sources: weather.gov · nhc.noaa.gov</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}

