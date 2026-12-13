import type { Metadata } from 'next';
import CatalogClient from './CatalogClient';

export const metadata: Metadata = { title: 'Загварын сан' };

export default function TemplatesPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  return <CatalogClient initial={searchParams} />;
}
