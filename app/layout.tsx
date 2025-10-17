import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from './context/AuthContext';
import { PortfolioProvider } from './context/PortfolioContext';
import { RentToOwnProvider } from './context/RentToOwnContext';
import { ApiProvider } from './contexts/ApiContext';
import './utils/debugCache'; // Initialize debug utilities

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'PropInvest - Property Investment Analysis Tool',
  description: 'Analyze real estate investments and make data-driven decisions',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>
          <ApiProvider>
            <PortfolioProvider>
              <RentToOwnProvider>
                {children}
              </RentToOwnProvider>
            </PortfolioProvider>
          </ApiProvider>
        </AuthProvider>
      </body>
    </html>
  );
}