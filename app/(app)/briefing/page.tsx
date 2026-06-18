'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import type { DailyBriefing } from '@/types';
import { MAX_BRIEFING_REGENERATIONS } from '@/lib/ai/briefing';

// Simple markdown renderer
function MarkdownContent({ content }: { content: string }) {
  const html = content
    .replace(/^## (.+)$/gm, '<h2 class="text-base font-semibold mt-5 mb-2 text-foreground">$1</h2>')
    .replace(/^### (.+)$/gm, '<h3 class="text-sm font-semibold mt-4 mb-1 text-foreground">$1</h3>')
    .replace(/^\*\*(.+?)\*\*/gm, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 text-sm text-foreground/90 list-disc">$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4 text-sm text-foreground/90 list-decimal">$2</li>')
    .replace(/\n\n/g, '</p><p class="mb-2 text-sm text-muted-foreground leading-relaxed">')
    .replace(/\n/g, '<br>');
  return (
    <div
      className="prose-sm prose-invert max-w-none leading-relaxed"
      dangerouslySetInnerHTML={{ __html: `<p class="mb-2 text-sm text-muted-foreground leading-relaxed">${html}</p>` }}
    />
  );
}

export default function BriefingPage() {
  const [isRegenerating, setIsRegenerating] = useState(false);
  const qc = useQueryClient();

  const { data: briefing, isLoading, error } = useQuery<DailyBriefing>({
    queryKey: ['briefing'],
    queryFn: async () => {
      const res = await fetch('/api/ai/briefing');
      if (!res.ok) throw new Error('Failed to load briefing');
      return (await res.json()).data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  async function handleRegenerate() {
    setIsRegenerating(true);
    try {
      const res = await fetch('/api/ai/briefing', { method: 'POST' });
      if (res.status === 429) {
        toast.error('Daily regeneration limit reached (3/day)');
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      qc.setQueryData(['briefing'], data.data);
      toast.success('Briefing regenerated');
    } catch {
      toast.error('Failed to regenerate briefing');
    } finally {
      setIsRegenerating(false);
    }
  }

  const regenerationsUsed = briefing?.regeneration_count ?? 0;
  const canRegenerate = regenerationsUsed < MAX_BRIEFING_REGENERATIONS;

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-5 h-5 text-primary" />
            <h1 className="text-2xl font-semibold">Daily Briefing</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {briefing && (
            <span className="text-xs text-muted-foreground">
              {MAX_BRIEFING_REGENERATIONS - regenerationsUsed} of {MAX_BRIEFING_REGENERATIONS} regenerations left
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleRegenerate}
            disabled={!canRegenerate || isRegenerating || isLoading}
          >
            {isRegenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            )}
            Regenerate
          </Button>
        </div>
      </div>

      {/* Content */}
      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3 mt-4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      )}

      {error && !isLoading && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium">Couldn&apos;t generate your briefing</p>
            <Button variant="link" className="text-xs p-0 h-auto text-destructive" onClick={handleRegenerate}>
              Try again
            </Button>
          </div>
        </div>
      )}

      {isRegenerating && (
        <div className="flex items-center gap-3 py-8 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Generating your briefing…</span>
        </div>
      )}

      {briefing && !isRegenerating && (
        <div className="helm-surface rounded-xl p-6">
          <MarkdownContent content={briefing.content} />
        </div>
      )}
    </div>
  );
}
