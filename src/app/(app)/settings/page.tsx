import type { Metadata } from 'next';
import SettingsClient, { type Tab } from './SettingsClient';

export const metadata: Metadata = { title: 'Тохиргоо' };

const TABS: Tab[] = ['profile', 'reminders', 'appearance', 'account'];

export default function SettingsPage({ searchParams }: { searchParams: { tab?: string } }) {
  const tab = TABS.includes(searchParams.tab as Tab) ? (searchParams.tab as Tab) : 'profile';
  return <SettingsClient initialTab={tab} />;
}
