import { ArrowUpRight, FileSearch } from 'lucide-react';
import type { Document } from '../types';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';
import { cn } from '../lib/utils';

interface Props {
  filteredDocuments: Document[];
  isLoading?: boolean;
  hasFilters?: boolean;
  onResetFilters?: () => void;
  onSelectDocument: (id: string) => void;
}

function getStatusMeta(status?: Document['status']) {
  if (status === 'reviewed') {
    return {
      label: 'Reviewed',
      dot: 'bg-emerald-500',
      badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
      action: 'View',
    };
  }
  if (status === 'in_progress') {
    return {
      label: 'In Progress',
      dot: 'bg-amber-500',
      badge: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
      action: 'Resume',
    };
  }
  return {
    label: 'Ready',
    dot: 'bg-blue-500',
    badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
    action: 'Review',
  };
}

export function DocumentBrowseTab({
  filteredDocuments,
  isLoading = false,
  hasFilters = false,
  onResetFilters,
  onSelectDocument,
}: Props) {
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                ID
              </th>
              <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Clinical Note
              </th>
              <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Category
              </th>
              <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Created
              </th>
              <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Status
              </th>
              <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-right">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  <td className="py-3.5 px-4"><Skeleton className="h-4 w-20" /></td>
                  <td className="py-3.5 px-4"><Skeleton className="h-4 w-56" /></td>
                  <td className="py-3.5 px-4"><Skeleton className="h-5 w-24 rounded-full" /></td>
                  <td className="py-3.5 px-4"><Skeleton className="h-4 w-28" /></td>
                  <td className="py-3.5 px-4"><Skeleton className="h-5 w-20 rounded-full" /></td>
                  <td className="py-3.5 px-4 text-right"><Skeleton className="h-7 w-16 ml-auto" /></td>
                </tr>
              ))
            ) : filteredDocuments.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-16 px-4 text-center">
                  <div className="flex flex-col items-center gap-2.5">
                    <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                      <FileSearch className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      No matching clinical notes
                    </p>
                    <p className="text-xs text-muted-foreground max-w-xs">
                      Try adjusting your search query, category, or status filter.
                    </p>
                    {hasFilters && onResetFilters && (
                      <Button variant="outline" size="sm" onClick={onResetFilters} className="mt-1">
                        Reset filters
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              filteredDocuments.map((doc) => {
                const status = getStatusMeta(doc.status);
                const formattedDate = doc.createdAt
                  ? new Date(doc.createdAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : '—';

                return (
                  <tr
                    key={doc.id}
                    onClick={() => onSelectDocument(doc.id)}
                    className="group cursor-pointer hover:bg-muted/45 transition-colors"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                        {doc.id}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-sm font-medium text-foreground">
                        {doc.title || `Note ${doc.id}`}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-foreground/85">
                        {doc.category || 'General'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formattedDate}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                          status.badge,
                        )}
                      >
                        <span className={cn('h-1.5 w-1.5 rounded-full', status.dot)} />
                        {status.label}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2.5 text-xs font-medium text-muted-foreground group-hover:text-foreground gap-1"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectDocument(doc.id);
                        }}
                      >
                        {status.action}
                        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
