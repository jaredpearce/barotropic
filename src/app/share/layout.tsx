import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Shared Forecast - Barotropic',
  description: 'A shared Barotropic forecast reconstructed from link data.',
};

export default function ShareLayout({ children }: { children: React.ReactNode }) {
  return children;
}
