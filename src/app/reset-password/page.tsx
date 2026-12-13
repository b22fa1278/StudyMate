import type { Metadata } from 'next';
import ResetForm from './ResetForm';

export const metadata: Metadata = { title: 'Шинэ нууц үг' };

export default function ResetPasswordPage() {
  return <ResetForm />;
}
