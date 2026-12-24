import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ProtoHub Cloud — Hosted Prototype Specs & Team Review',
  description:
    '1-click hosted HTML prototypes with password protection, stakeholder comments, and AI coding agent sync.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-blue-500/30 selection:text-blue-100">
        {children}
      </body>
    </html>
  );
}
