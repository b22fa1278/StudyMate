import type { Metadata } from 'next';
import SearchClient from './SearchClient';

export const metadata: Metadata = { title: 'Хайлт' };

export default function SearchPage({ searchParams }: { searchParams: { q?: string } }) {
  return <SearchClient q={(searchParams.q ?? '').slice(0, 100)} />;
}
