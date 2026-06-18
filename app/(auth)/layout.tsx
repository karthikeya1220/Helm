import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In — Helm',
  description: 'Sign in to your Helm AI Chief of Staff account.',
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-sm">H</span>
          </div>
          <span className="text-xl font-semibold tracking-tight">Helm</span>
        </div>
        {children}
      </div>
    </div>
  );
}
