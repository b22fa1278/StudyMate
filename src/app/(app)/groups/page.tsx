import type { Metadata } from 'next';
import GroupsClient from './GroupsClient';

export const metadata: Metadata = { title: 'Бүлгүүд' };

export default function GroupsPage({ searchParams }: { searchParams: { join?: string } }) {
  return <GroupsClient joinCode={(searchParams.join ?? '').slice(0, 12)} />;
}
