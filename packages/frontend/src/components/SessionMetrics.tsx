import { Target } from 'lucide-react';
import type { Annotation } from '../types';
import {
  MEDICAL_ENTITIES,
  MEDICAL_LABELS,
  type MedicalEntityLabel,
} from '../constants/labels';
import { useSessionMetrics } from '../hooks/useSessionMetrics';
import { cn } from '../lib/utils';

interface Props {
  annotations: Annotation[];
}

export function SessionMetrics({ annotations }: Props) {
  const { suggestionsCount, acceptedCount, rejectedCount, accuracy, getLabelCount } =
    useSessionMetrics(annotations);

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (accuracy / 100) * circumference;

  const ringStroke =
    accuracy >= 80
      ? '#10b981'
      : accuracy >= 50
        ? 'hsl(var(--primary))'
        : '#ef4444';

  const accuracyTextClass =
    accuracy >= 80
      ? 'text-emerald-600 dark:text-emerald-400'
      : accuracy >= 50
        ? 'text-primary'
        : 'text-rose-600 dark:text-rose-400';

  const entityLabels = Object.values(MEDICAL_ENTITIES) as MedicalEntityLabel[];
  const maxCount = Math.max(...entityLabels.map((l) => getLabelCount(l)), 1);

  return (
    <div className="p-4 space-y-5">
      {/* Accuracy Ring Card */}
      <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0 flex items-center justify-center">
          <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              strokeWidth="5"
              className="stroke-muted"
            />
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke={ringStroke}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-500 ease-out"
            />
          </svg>
          <span className="absolute text-sm font-semibold tabular-nums text-foreground">
            {accuracy}%
          </span>
        </div>

        <div className="min-w-0 space-y-2">
          <div>
            <div className="text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
              AI Accuracy
            </div>
            <div className={cn('text-xl font-semibold tabular-nums leading-tight', accuracyTextClass)}>
              {accuracy}%
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Target className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="tabular-nums">
              <strong className="font-semibold text-foreground">{suggestionsCount}</strong> pending
            </span>
          </div>
        </div>
      </div>

      {/* Accepted / Rejected Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-border bg-emerald-500/[0.04] px-3.5 py-3">
          <div className="text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
            Accepted
          </div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {acceptedCount}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-rose-500/[0.04] px-3.5 py-3">
          <div className="text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
            Rejected
          </div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-rose-600 dark:text-rose-400">
            {rejectedCount}
          </div>
        </div>
      </div>

      {/* Label Distribution */}
      <div className="space-y-3 pt-1">
        <div className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
          Label Distribution
        </div>
        <div className="space-y-3">
          {entityLabels.map((label) => {
            const count = getLabelCount(label);
            const pct = (count / maxCount) * 100;
            const cfg = MEDICAL_LABELS[label as keyof typeof MEDICAL_LABELS];

            return (
              <div key={label} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 text-muted-foreground min-w-0 truncate">
                    <span className={cn('h-2 w-2 rounded-full shrink-0', cfg?.dotClass)} />
                    <span className="truncate">{cfg?.shortLabel || label}</span>
                  </span>
                  <span className="font-semibold tabular-nums text-foreground shrink-0">
                    {count}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-[width] duration-500 ease-out',
                      cfg?.dotClass || 'bg-primary',
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
