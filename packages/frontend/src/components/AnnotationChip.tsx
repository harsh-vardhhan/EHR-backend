import { Check, Undo, X } from 'lucide-react';
import type { Annotation } from '../types';
import { Button } from './ui/button';
import { Segmented } from './ui/segmented';
import { MEDICAL_LABELS } from '../constants/labels';
import { ANNOTATION_SOURCE, ANNOTATION_STATUS } from '../constants/status';
import { cn } from '../lib/utils';

interface Props {
  annotation: Annotation;
  isActive?: boolean;
  onUpdate?: (updates: Partial<Annotation>) => void;
  onClick?: () => void;
}

export function AnnotationChip({ annotation, isActive = false, onUpdate, onClick }: Props) {
  const { label, text, status, confidence, source, assertion, conceptCode } = annotation;
  const cfg = MEDICAL_LABELS[label as keyof typeof MEDICAL_LABELS];
  const isSuggested = status === ANNOTATION_STATUS.SUGGESTED;

  return (
    <div
      onClick={onClick}
      className={cn(
        'group rounded-lg border border-border border-l-[3px] bg-card px-3 py-2.5 cursor-pointer transition-colors',
        cfg?.accentBorderClass || 'border-l-border',
        isActive
          ? 'ring-1 ring-primary border-primary/50 bg-primary/[0.04]'
          : 'hover:bg-muted/50',
      )}
    >
      {/* Top row: entity text + action buttons */}
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13.5px] font-medium text-foreground leading-snug">
          {text}
        </span>

        {onUpdate && (
          <div
            className="flex items-center gap-1 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            {isSuggested ? (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 rounded-md text-emerald-600 hover:text-emerald-700 hover:bg-emerald-500/15"
                  onClick={() => onUpdate({ status: ANNOTATION_STATUS.ACCEPTED })}
                  title="Accept (a)"
                >
                  <Check className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  onClick={() => onUpdate({ status: ANNOTATION_STATUS.REJECTED })}
                  title="Reject (r)"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 rounded-md text-muted-foreground hover:text-foreground"
                onClick={() => onUpdate({ status: ANNOTATION_STATUS.SUGGESTED })}
                title="Undo (u)"
              >
                <Undo className="h-3 w-3" />
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Metadata row */}
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="truncate">
          {cfg?.shortLabel || label}
          {source === ANNOTATION_SOURCE.LLM && confidence !== undefined && (
            <span className="ml-1.5 tabular-nums opacity-80">
              · {Math.round(confidence > 1 ? confidence : confidence * 100)}%
            </span>
          )}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {assertion === 'negated' && (
            <span className="text-[9.5px] font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-400">
              Negated
            </span>
          )}
          {assertion === 'possible' && (
            <span className="text-[9.5px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
              Possible
            </span>
          )}
          {conceptCode && (
            <span className="font-mono text-[10px] rounded bg-muted px-1.5 py-0.5 text-foreground/80">
              {conceptCode}
            </span>
          )}
        </div>
      </div>

      {/* Assertion toggle (smoothly revealed only when active to avoid hover layout-shift flicker) */}
      {onUpdate && status !== ANNOTATION_STATUS.REJECTED && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={cn(
            'grid transition-[grid-template-rows,opacity,visibility] duration-150 ease-out',
            isActive
              ? 'grid-rows-[1fr] opacity-100 visible'
              : 'grid-rows-[0fr] opacity-0 invisible pointer-events-none',
          )}
          aria-hidden={!isActive}
        >
          <div className="overflow-hidden">
            <div className="mt-2 pt-2 border-t border-border/60">
              <Segmented
                size="small"
                value={assertion || 'positive'}
                onChange={(value) => onUpdate({ assertion: value as Annotation['assertion'] })}
                options={[
                  { label: 'Positive', value: 'positive' },
                  { label: 'Negated', value: 'negated' },
                  { label: 'Possible', value: 'possible' },
                ]}
                block
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
