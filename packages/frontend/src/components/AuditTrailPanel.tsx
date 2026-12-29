import {
  CheckCircle2,
  Clock,
  Database,
  Edit,
  Lock,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useAuditLogs } from '../hooks/queries/useAuditLogs';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { cn } from '../lib/utils';

interface Props {
  documentId: string;
}

function getEventMeta(actionType: string) {
  switch (actionType) {
    case 'INGESTION_COMPLETED':
      return {
        icon: <Database className="h-3 w-3" />,
        dot: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/25',
      };
    case 'LLM_EXTRACTION_SUCCESS':
      return {
        icon: <Sparkles className="h-3 w-3" />,
        dot: 'text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/25',
      };
    case 'ANNOTATION_ACCEPTED':
      return {
        icon: <CheckCircle2 className="h-3 w-3" />,
        dot: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
      };
    case 'ANNOTATION_REJECTED':
      return {
        icon: <XCircle className="h-3 w-3" />,
        dot: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/25',
      };
    case 'ANNOTATION_CREATED':
      return {
        icon: <PlusCircle className="h-3 w-3" />,
        dot: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/25',
      };
    case 'ANNOTATION_UPDATED':
    case 'ANNOTATION_CORRECTED':
      return {
        icon: <Edit className="h-3 w-3" />,
        dot: 'text-amber-700 dark:text-amber-400 bg-amber-500/10 border-amber-500/25',
      };
    default:
      return {
        icon: <Clock className="h-3 w-3" />,
        dot: 'text-muted-foreground bg-muted border-border',
      };
  }
}

function formatActionType(action: string) {
  if (action.startsWith('LLM_')) {
    return (
      'LLM ' +
      action
        .slice(4)
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase())
    );
  }
  return action
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatRelativeTime(isoString: string) {
  try {
    const dt = new Date(isoString);
    const diffSec = Math.round((Date.now() - dt.getTime()) / 1000);
    if (diffSec < 60) return 'just now';
    const diffMin = Math.round(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.round(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function AuditTrailPanel({ documentId }: Props) {
  const { data: logs, isLoading, error, refetch, isRefetching } = useAuditLogs(documentId);

  if (documentId === 'preview') {
    return (
      <div className="p-8 text-center flex flex-col items-center gap-2">
        <ShieldAlert className="h-6 w-6 text-muted-foreground stroke-[1.5]" />
        <p className="text-xs font-medium text-foreground">Preview mode</p>
        <p className="text-[11px] text-muted-foreground">
          Audit logging is disabled for stateless previews.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Compact Metadata Strip (no duplicate header title) */}
      <div className="px-4 py-2.5 flex items-center justify-between border-b border-border/60 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
            {isLoading ? 'Loading…' : `${logs?.length ?? 0} event${logs?.length === 1 ? '' : 's'}`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide">
            <Lock className="h-2.5 w-2.5" />
            WORM
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => refetch()}
          disabled={isRefetching}
          className="h-6 w-6 text-muted-foreground hover:text-foreground"
          title="Refresh audit logs"
        >
          <RefreshCw className={cn('h-3 w-3', isRefetching && 'animate-spin')} />
        </Button>
      </div>

      {/* Linear-style Activity Feed */}
      <div className="p-4 flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-start gap-3">
                <Skeleton className="h-6 w-6 rounded-full shrink-0" />
                <div className="flex-1 space-y-1.5 pt-0.5">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="py-10 text-center flex flex-col items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-destructive stroke-[1.5]" />
            <p className="text-xs font-medium text-foreground">Could not load audit trail</p>
            <p className="text-[11px] text-muted-foreground">{error.message}</p>
          </div>
        ) : !logs || logs.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center gap-2 text-muted-foreground">
            <Clock className="h-6 w-6 stroke-[1.5] opacity-60" />
            <p className="text-xs font-medium">No events recorded yet</p>
          </div>
        ) : (
          <ol className="relative space-y-4 before:absolute before:left-[11px] before:top-3 before:bottom-3 before:w-px before:bg-border">
            {logs.map((log, idx) => {
              const meta = getEventMeta(log.actionType);
              const dt = new Date(log.createdAt);
              const fullTimestamp = dt.toLocaleString();

              return (
                <li key={log.logId || idx} className="relative flex items-start gap-3">
                  <span
                    className={cn(
                      'relative z-10 h-6 w-6 rounded-full border flex items-center justify-center shrink-0 mt-0.5',
                      meta.dot,
                    )}
                  >
                    {meta.icon}
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {formatActionType(log.actionType)}
                      </span>
                      <time
                        dateTime={log.createdAt}
                        title={fullTimestamp}
                        className="text-[10.5px] text-muted-foreground tabular-nums shrink-0"
                      >
                        {formatRelativeTime(log.createdAt)}
                      </time>
                    </div>
                    <p className="text-[11.5px] text-muted-foreground leading-snug break-words">
                      {log.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
