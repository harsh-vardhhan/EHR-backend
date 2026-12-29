import { useMemo, useState } from 'react';
import { Inbox, Link2, Tags } from 'lucide-react';
import type { Annotation, Relationship } from '../types';
import { AnnotationChip } from './AnnotationChip';
import { RelationshipsPanel } from './RelationshipsPanel';
import { ANNOTATION_STATUS } from '../constants/status';
import { cn } from '../lib/utils';

interface Props {
  annotations: Annotation[];
  activeAnnotationId?: string | null;
  onUpdate: (id: string, updates: Partial<Annotation>) => void;
  onChipClick: (id: string) => void;
  relationships?: Relationship[];
  onCreateRelationship?: (sourceId: string, targetId: string, type: string) => void;
  onDeleteRelationship?: (relationshipId: string) => void;
}

export function SuggestionsSidebar({
  annotations,
  activeAnnotationId = null,
  onUpdate,
  onChipClick,
  relationships = [],
  onCreateRelationship,
  onDeleteRelationship,
}: Props) {
  const [activeTab, setActiveTab] = useState<'annotations' | 'relationships'>('annotations');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'accepted'>('all');

  const validAnnotations = useMemo(
    () =>
      annotations
        .filter((ann) => ann.status !== ANNOTATION_STATUS.REJECTED)
        .sort((a, b) => a.startOffset - b.startOffset),
    [annotations],
  );

  const visibleAnnotations = useMemo(() => {
    if (statusFilter === 'pending') {
      return validAnnotations.filter((a) => a.status === ANNOTATION_STATUS.SUGGESTED);
    }
    if (statusFilter === 'accepted') {
      return validAnnotations.filter((a) => a.status !== ANNOTATION_STATUS.SUGGESTED);
    }
    return validAnnotations;
  }, [statusFilter, validAnnotations]);

  const pendingCount = useMemo(
    () => validAnnotations.filter((a) => a.status === ANNOTATION_STATUS.SUGGESTED).length,
    [validAnnotations],
  );

  const validRelationships = useMemo(
    () =>
      relationships.filter((rel) => {
        const s = validAnnotations.find((a) => a.id === rel.sourceAnnotationId);
        const t = validAnnotations.find((a) => a.id === rel.targetAnnotationId);
        return Boolean(s && t);
      }),
    [relationships, validAnnotations],
  );

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Tabs */}
      <div className="grid grid-cols-2 border-b border-border shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('annotations')}
          className={cn(
            'flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition-colors',
            activeTab === 'annotations'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <Tags className="h-3.5 w-3.5" />
          Entities
          <span className="text-[10px] tabular-nums rounded-full bg-muted px-1.5 py-0.5 text-muted-foreground">
            {validAnnotations.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('relationships')}
          className={cn(
            'flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition-colors',
            activeTab === 'relationships'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <Link2 className="h-3.5 w-3.5" />
          Relations
          <span className="text-[10px] tabular-nums rounded-full bg-muted px-1.5 py-0.5 text-muted-foreground">
            {validRelationships.length}
          </span>
        </button>
      </div>

      {activeTab === 'annotations' ? (
        <>
          {/* Compact Filter Pills */}
          <div className="px-3 py-2.5 border-b border-border/70 flex items-center gap-1 shrink-0">
            {[
              { id: 'all', label: `All (${validAnnotations.length})` },
              { id: 'pending', label: `Pending (${pendingCount})` },
              { id: 'accepted', label: `Done (${validAnnotations.length - pendingCount})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id as 'all' | 'pending' | 'accepted')}
                className={cn(
                  'px-2.5 py-1 rounded-md text-[11px] font-medium tabular-nums transition-colors',
                  statusFilter === pill.id
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Entity List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {visibleAnnotations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground gap-2">
                <Inbox className="h-7 w-7 stroke-[1.5] opacity-60" />
                <span className="text-xs font-medium">No entities in this view</span>
              </div>
            ) : (
              visibleAnnotations.map((ann) => (
                <AnnotationChip
                  key={ann.id}
                  annotation={ann}
                  isActive={activeAnnotationId === ann.id}
                  onUpdate={(updates) => onUpdate(ann.id, updates)}
                  onClick={() => onChipClick(ann.id)}
                />
              ))
            )}
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-3">
          <RelationshipsPanel
            validAnnotations={validAnnotations}
            validRelationships={validRelationships}
            onCreateRelationship={onCreateRelationship}
            onDeleteRelationship={onDeleteRelationship}
          />
        </div>
      )}
    </div>
  );
}
