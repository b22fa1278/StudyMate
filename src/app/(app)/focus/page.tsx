import type { Metadata } from 'next';
import FocusClient from './FocusClient';

export const metadata: Metadata = { title: 'Төвлөрөх' };

export default function FocusPage({ searchParams }: { searchParams: { task?: string; course?: string } }) {
  return <FocusClient initialTask={searchParams.task ?? ''} initialCourse={searchParams.course ?? ''} />;
}
