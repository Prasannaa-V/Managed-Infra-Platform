import type { Metadata } from 'next';
import './globals.css';
import Navbar from '../components/Navbar';
import Toast from '../components/Toast';

export const metadata: Metadata = {
  title: 'Managed Infra Platform',
  description: 'Managed deployments with live logs and hostname routing',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Navbar />
        {children}
        <Toast />
      </body>
    </html>
  );
}
