import { memo, useMemo } from 'react';
import type { RefObject } from 'react';
import { Check, X } from 'lucide-react';
import type { Annotation, Relationship } from '../types';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { useDocumentSegments } from '../hooks/useDocumentSegments';
import { MEDICAL_LABELS } from '../constants/labels';
import { ANNOTATION_STATUS } from '../constants/status';
import { cn } from '../lib/utils';

interface Props {
  title?: string;
  category?: string;
  text: string;
  annotations: Annotation[];
  relationships?: Relationship[];
  containerRef: RefObject<HTMLDivElement | null>;
  activeAnnotationId: string | null;
  onSelectAnnotation?: (id: string) => void;
  onUpdate?: (id: string, updates: Partial<Annotation>) => void;
}

export const DocumentViewer = memo(function DocumentViewer({
  title,
  category,
  text,
  annotations,
  relationships = [],
  containerRef,
  activeAnnotationId,
  onSelectAnnotation,
  onUpdate,
}: Props) {
  const { segments } = useDocumentSegments({ text, annotations });

  const connectedAnnotationIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeAnnotationId) return set;
    set.add(activeAnnotationId);
    for (const rel of relationships) {
      if (rel.sourceAnnotationId === activeAnnotationId) {
        set.add(rel.targetAnnotationId);
      } else if (rel.targetAnnotationId === activeAnnotationId) {
        set.add(rel.sourceAnnotationId);
      }
    }
    return set;
  }, [activeAnnotationId, relationships]);

  return (
    <article className="max-w-[68ch] mx-auto px-5 sm:px-8 py-8 sm:py-12">
      {/* Clean Editorial Header */}
      <header className="mb-8 pb-6 border-b border-border">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          {category && (
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {category}
            </span>
          )}
          {category && <span className="text-muted-foreground/40">·</span>}
          <span className="text-[11px] text-muted-foreground">
            Select any text to add a manual annotation
          </span>
        </div>
        <h2 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-foreground leading-tight">
          {title || 'Clinical Note'}
        </h2>

        {/* Compact Color Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-4">
          {Object.values(MEDICAL_LABELS).map((cfg) => (
            <span key={cfg.id} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className={cn('h-2 w-2 rounded-full', cfg.dotClass)} />
              {cfg.shortLabel}
            </span>
          ))}
        </div>
      </header>

      {/* Clinical Note Body */}
      <div
        ref={containerRef}
        className="clinical-note-body text-[16.5px] sm:text-[17.5px] leading-[1.85] text-foreground/95"
      >
        {segments.map((seg, idx) => {
          if (seg.type === 'text') {
            return <span key={`text-${idx}`}>{seg.content}</span>;
          }

          const ann = seg.annotation!;
          const cfg = MEDICAL_LABELS[ann.label as keyof typeof MEDICAL_LABELS];
          const isActive = activeAnnotationId === ann.id;
          const isRejected = ann.status === ANNOTATION_STATUS.REJECTED;
          const isNegated = ann.assertion === 'negated';
          const isPossible = ann.assertion === 'possible';
          const isConnected =
            activeAnnotationId !== null && connectedAnnotationIds.has(ann.id) && !isActive;
          const isDimmed =
            activeAnnotationId !== null && !connectedAnnotationIds.has(ann.id);

          const markNode = (
            <mark
              id={`ann-${ann.id}`}
              onClick={() => onSelectAnnotation?.(ann.id)}
              className={cn(
                'ann-mark',
                !isRejected && !isNegated && cfg?.markClass,
                isNegated && 'ann-mark-negated',
                isRejected && 'ann-mark-rejected',
                isPossible && 'ann-mark-possible',
                isActive && 'ann-mark-active',
                isConnected && 'ann-mark-connected',
                isDimmed && 'ann-mark-dimmed',
              )}
            >
              {seg.content}
            </mark>
          );

          if (ann.status === ANNOTATION_STATUS.SUGGESTED && onUpdate) {
            return (
              <Popover key={ann.id}>
                <PopoverTrigger asChild>{markNode}</PopoverTrigger>
                <PopoverContent className="w-60 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <span className={cn('h-2 w-2 rounded-full', cfg?.dotClass)} />
                      {cfg?.shortLabel || ann.label}
                    </span>
                    {ann.conceptCode && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {ann.conceptCode}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1 h-8 gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                      onClick={() => onUpdate(ann.id, { status: ANNOTATION_STATUS.ACCEPTED })}
                    >
                      <Check className="h-3.5 w-3.5" /> Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 h-8 gap-1 text-destructive border-destructive/30 hover:bg-destructive/10 text-xs"
                      onClick={() => onUpdate(ann.id, { status: ANNOTATION_STATUS.REJECTED })}
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            );
          }

          return <span key={ann.id}>{markNode}</span>;
        })}
      </div>
    </article>
  );
});
