import type { Metadata } from 'next';
import BillingClient from './BillingClient';

export const metadata: Metadata = { title: 'Багц ба төлбөр' };

export default function BillingPage({ searchParams }: { searchParams: { plan?: string } }) {
  return <BillingClient preselect={searchParams.plan ?? null} />;
}
