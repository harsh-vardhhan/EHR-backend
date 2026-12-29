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
        icon: <Database className="h-3.5 w-3.5" />,
        className: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
      };
    case 'LLM_EXTRACTION_SUCCESS':
      return {
        icon: <Sparkles className="h-3.5 w-3.5" />,
        className: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
      };
    case 'ANNOTATION_ACCEPTED':
      return {
        icon: <CheckCircle2 className="h-3.5 w-3.5" />,
        className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      };
    case 'ANNOTATION_REJECTED':
      return {
        icon: <XCircle className="h-3.5 w-3.5" />,
        className: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
      };
    case 'ANNOTATION_CREATED':
      return {
        icon: <PlusCircle className="h-3.5 w-3.5" />,
        className: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
      };
    case 'ANNOTATION_UPDATED':
    case 'ANNOTATION_CORRECTED':
      return {
        icon: <Edit className="h-3.5 w-3.5" />,
        className: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
      };
    default:
      return {
        icon: <Clock className="h-3.5 w-3.5" />,
        className: 'bg-muted text-muted-foreground',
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

export function AuditTrailPanel({ documentId }: Props) {
  const { data: logs, isLoading, error, refetch, isRefetching } = useAuditLogs(documentId);

  if (documentId === 'preview') {
    return (
      <div className="p-8 text-center flex flex-col items-center gap-2">
        <ShieldAlert className="h-7 w-7 text-muted-foreground stroke-[1.5]" />
        <p className="text-sm font-medium text-foreground">Preview Mode</p>
        <p className="text-xs text-muted-foreground">
          Compliance auditing is disabled for stateless preview notes.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 flex items-center justify-between border-b border-border/70">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-foreground">Audit Trail</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-medium">
            <Lock className="h-2.5 w-2.5" />
            WORM
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => refetch()}
          disabled={isRefetching}
          className="h-7 w-7 text-muted-foreground hover:text-foreground"
          title="Refresh audit logs"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', isRefetching && 'animate-spin')} />
        </Button>
      </div>

      <div className="p-4 flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        ) : error ? (
          <div className="py-10 text-center flex flex-col items-center gap-2">
            <ShieldAlert className="h-7 w-7 text-destructive stroke-[1.5]" />
            <p className="text-sm font-medium">Could not load audit logs</p>
            <p className="text-xs text-muted-foreground">{error.message}</p>
          </div>
        ) : !logs || logs.length === 0 ? (
          <div className="py-10 text-center flex flex-col items-center gap-2 text-muted-foreground">
            <Clock className="h-7 w-7 stroke-[1.5] opacity-60" />
            <p className="text-xs font-medium">No audit events recorded yet</p>
          </div>
        ) : (
          <ol className="relative space-y-3 before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-px before:bg-border">
            {logs.map((log, idx) => {
              const meta = getEventMeta(log.actionType);
              const dt = new Date(log.createdAt);
              return (
                <li key={log.logId || idx} className="relative pl-9">
                  <span
                    className={cn(
                      'absolute left-0 top-1 h-7 w-7 rounded-full border border-border flex items-center justify-center bg-background',
                      meta.className,
                    )}
                  >
                    {meta.icon}
                  </span>
                  <div className="rounded-lg border border-border bg-card p-3">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-foreground">
                        {formatActionType(log.actionType)}
                      </span>
                      <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">
                        {dt.toLocaleDateString([], { month: 'short', day: 'numeric' })} ·{' '}
                        {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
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
