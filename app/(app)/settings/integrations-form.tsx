'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link2, Unlink, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

export function SettingsIntegrations() {
  const qc = useQueryClient();
  const [linearToken, setLinearToken] = useState('');

  const { data: integrations, isLoading } = useQuery({
    queryKey: ['integrations'],
    queryFn: async () => {
      const res = await fetch('/api/integrations');
      if (!res.ok) throw new Error('Failed to load integrations');
      return (await res.json()).data;
    },
  });

  const saveIntegration = useMutation({
    mutationFn: async (data: { provider: string; access_token: string }) => {
      const res = await fetch('/api/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to save integration');
      return (await res.json()).data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['integrations'] });
      toast.success('Integration saved successfully');
      setLinearToken('');
    },
    onError: () => toast.error('Failed to save integration'),
  });

  const syncLinear = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/integrations/linear/sync', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to sync Linear');
      return await res.json();
    },
    onSuccess: (data) => {
      toast.success(`Synced ${data.count} tasks from Linear`);
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: () => toast.error('Failed to sync tasks from Linear'),
  });

  const linearIntegration = integrations?.find((i: any) => i.provider === 'linear');

  const handleSaveLinear = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linearToken) return;
    saveIntegration.mutate({ provider: 'linear', access_token: linearToken });
  };

  if (isLoading) {
    return <div className="h-40 flex items-center justify-center text-muted-foreground">Loading integrations...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Linear Integration Card */}
      <div className="helm-surface rounded-xl p-6 border border-border">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-[#5E6AD2]/10 border border-[#5E6AD2]/20 flex items-center justify-center">
              {/* Linear Logo Placeholder */}
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M13.25 10.75L10.75 13.25" stroke="#5E6AD2" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M10.25 7.75C11.6307 7.75 12.75 6.63071 12.75 5.25C12.75 3.86929 11.6307 2.75 10.25 2.75C8.86929 2.75 7.75 3.86929 7.75 5.25C7.75 6.63071 8.86929 7.75 10.25 7.75Z" stroke="#5E6AD2" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M13.75 21.25C15.1307 21.25 16.25 20.1307 16.25 18.75C16.25 17.3693 15.1307 16.25 13.75 16.25C12.3693 16.25 11.25 17.3693 11.25 18.75C11.25 20.1307 12.3693 21.25 13.75 21.25Z" stroke="#5E6AD2" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div>
              <h3 className="font-medium text-lg">Linear</h3>
              <p className="text-sm text-muted-foreground">Sync your assigned issues to Helm automatically.</p>
            </div>
          </div>
          {linearIntegration ? (
            <div className="px-3 py-1 bg-green-500/10 text-green-500 rounded-full text-xs font-medium border border-green-500/20">
              Connected
            </div>
          ) : (
            <div className="px-3 py-1 bg-muted text-muted-foreground rounded-full text-xs font-medium border border-border">
              Not Connected
            </div>
          )}
        </div>

        {linearIntegration ? (
          <div className="space-y-4 pt-4 border-t border-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Integration Active</p>
                <p className="text-xs text-muted-foreground mt-1">Your issues are syncing automatically.</p>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => syncLinear.mutate()}
                  disabled={syncLinear.isPending}
                >
                  {syncLinear.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                  Sync Now
                </Button>
                {/* Disconnect would go here */}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveLinear} className="space-y-4 pt-4 border-t border-border">
            <div className="space-y-2">
              <Label htmlFor="linear_token">Personal Access Token</Label>
              <div className="flex gap-2">
                <Input
                  id="linear_token"
                  type="password"
                  placeholder="lin_api_..."
                  value={linearToken}
                  onChange={(e) => setLinearToken(e.target.value)}
                  className="max-w-md"
                />
                <Button type="submit" disabled={!linearToken || saveIntegration.isPending}>
                  {saveIntegration.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4 mr-2" />}
                  Connect
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Create a token in your Linear settings under API &gt; Personal API keys.
              </p>
            </div>
          </form>
        )}
      </div>

      {/* Google Integration Card */}
      <div className="helm-surface rounded-xl p-6 border border-border">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-[#EA4335]/10 border border-[#EA4335]/20 flex items-center justify-center">
              {/* Google Logo Placeholder */}
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M21.8055 10.0415H21V10H12V14H17.6515C16.827 16.3285 14.6115 18 12 18C8.6865 18 6 15.3135 6 12C6 8.6865 8.6865 6 12 6C13.5295 6 14.921 6.577 15.9805 7.5195L18.809 4.691C17.023 3.0265 14.634 2 12 2C6.4775 2 2 6.4775 2 12C2 17.5225 6.4775 22 12 22C17.5225 22 22 17.5225 22 12C22 11.3295 21.931 10.675 21.8055 10.0415Z" fill="#EA4335"/>
                <path d="M3.15302 7.3455L6.43852 9.755C7.32752 7.554 9.48052 6 12 6C13.5295 6 14.921 6.577 15.9805 7.5195L18.809 4.691C17.023 3.0265 14.634 2 12 2C8.15902 2 4.82802 4.1685 3.15302 7.3455Z" fill="#FBBC05"/>
                <path d="M12 22C14.583 22 16.93 21.0115 18.7045 19.404L15.6095 16.785C14.5718 17.5742 13.3037 18.0011 12 18C9.399 18 7.1905 16.3415 6.3585 14.027L3.0975 16.5395C4.7525 19.778 8.1135 22 12 22Z" fill="#34A853"/>
                <path d="M21.8055 10.0415H21V10H12V14H17.6515C17.2571 15.1082 16.5467 16.0766 15.608 16.7855L15.6095 16.7845L18.7045 19.4035C18.4855 19.6025 22 17 22 12C22 11.3295 21.931 10.675 21.8055 10.0415Z" fill="#4285F4"/>
              </svg>
            </div>
            <div>
              <h3 className="font-medium text-lg">Google</h3>
              <p className="text-sm text-muted-foreground">Sync Calendar events and Gmail commitments.</p>
            </div>
          </div>
          {integrations?.find((i: any) => i.provider === 'google') ? (
            <div className="px-3 py-1 bg-green-500/10 text-green-500 rounded-full text-xs font-medium border border-green-500/20">
              Connected
            </div>
          ) : (
            <div className="px-3 py-1 bg-muted text-muted-foreground rounded-full text-xs font-medium border border-border">
              Not Connected
            </div>
          )}
        </div>

        {integrations?.find((i: any) => i.provider === 'google') ? (
          <div className="space-y-4 pt-4 border-t border-border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Integration Active</p>
                <p className="text-xs text-muted-foreground mt-1">Calendar and Gmail sync is enabled.</p>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    const promise = fetch('/api/integrations/google/sync-calendar', { method: 'POST' }).then(res => res.json());
                    toast.promise(promise, {
                      loading: 'Syncing calendar...',
                      success: (data) => {
                        qc.invalidateQueries({ queryKey: ['tasks'] });
                        return `Synced ${data.count} calendar events!`;
                      },
                      error: 'Failed to sync calendar'
                    });
                  }}
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Sync Calendar
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    const promise = fetch('/api/integrations/google/sync-gmail', { method: 'POST' }).then(res => res.json());
                    toast.promise(promise, {
                      loading: 'Parsing emails with AI...',
                      success: (data) => {
                        qc.invalidateQueries({ queryKey: ['tasks'] });
                        return `Extracted ${data.count} tasks from Gmail!`;
                      },
                      error: 'Failed to parse emails'
                    });
                  }}
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Sync Gmail
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4 pt-4 border-t border-border">
            <Button asChild>
              <a href="/api/integrations/google/auth">
                <Link2 className="w-4 h-4 mr-2" />
                Connect Google Account
              </a>
            </Button>
            <p className="text-xs text-muted-foreground mt-2">
              Requires <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> to be set in your environment.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
