import { useState } from 'react';
import type { Annotation, Relationship } from '../types';
import { Button } from './ui/button';
import { Link2, Trash2, PlusCircle } from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from './ui/tooltip';
import {
  HeaderSection,
  HeaderText,
  CountText,
  RelationshipsScrollContainer,
  ManualLinkerCard,
  StyledSelect,
  RelationCard,
  RelationInfo,
  RelationRow,
  SourceEntityWrapper,
  TargetEntityWrapper,
  RelationLinkWrapper,
  RelationBadge,
  RelationArrowLine,
  ConfidenceRow,
  ConfidenceDot,
  EntitySpan,
  DeleteButton,
} from './SuggestionsSidebar.styles';

interface RelationshipsPanelProps {
  validAnnotations: Annotation[];
  validRelationships: Relationship[];
  onCreateRelationship?: (sourceId: string, targetId: string, type: string) => void;
  onDeleteRelationship?: (relationshipId: string) => void;
}

export function RelationshipsPanel({
  validAnnotations,
  validRelationships,
  onCreateRelationship,
  onDeleteRelationship,
}: RelationshipsPanelProps) {
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [relationType, setRelationType] = useState('associated_with');

  const handleCreateRelation = () => {
    if (!sourceId || !targetId || !relationType) return;
    if (sourceId === targetId) return;

    onCreateRelationship?.(sourceId, targetId, relationType);
    setSourceId('');
    setTargetId('');
  };

  return (
    <>
      <HeaderSection>
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-indigo-500" />
          <HeaderText>Semantic Relations</HeaderText>
        </div>
        <CountText>{validRelationships.length}</CountText>
      </HeaderSection>

      <RelationshipsScrollContainer>
        <ManualLinkerCard>
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
            <PlusCircle className="h-3.5 w-3.5 text-emerald-500" />
            Manual Link Creator
          </div>

          <div className="flex flex-col gap-2.5">
            <div>
              <label className="text-[10px] font-bold text-muted-foreground block mb-1">SOURCE ENTITY</label>
              <StyledSelect
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
              >
                <option value="">-- Choose Head Entity --</option>
                {validAnnotations.map((ann) => (
                  <option key={ann.id} value={ann.id}>
                    {ann.text} ({ann.label})
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div>
              <label className="text-[10px] font-bold text-muted-foreground block mb-1">RELATIONSHIP TYPE</label>
              <StyledSelect
                value={relationType}
                onChange={(e) => setRelationType(e.target.value)}
              >
                <option value="treatment_for">treatment_for</option>
                <option value="contraindicated_with">contraindicated_with</option>
                <option value="associated_with">associated_with</option>
                <option value="relates_to">relates_to</option>
              </StyledSelect>
            </div>

            <div>
              <label className="text-[10px] font-bold text-muted-foreground block mb-1">TARGET ENTITY</label>
              <StyledSelect
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                <option value="">-- Choose Tail Entity --</option>
                {validAnnotations.map((ann) => (
                  <option key={ann.id} value={ann.id}>
                    {ann.text} ({ann.label})
                  </option>
                ))}
              </StyledSelect>
            </div>

            <Button
              variant="default"
              size="sm"
              className="w-full mt-1.5 font-semibold text-xs shadow-sm bg-indigo-600 hover:bg-indigo-700 text-white"
              disabled={!sourceId || !targetId || sourceId === targetId}
              onClick={handleCreateRelation}
            >
              Link Entities
            </Button>
          </div>
        </ManualLinkerCard>

        <TooltipProvider delayDuration={150}>
          <div className="mt-4 flex flex-col gap-3">
            {validRelationships.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground gap-3">
                <Link2 className="h-8 w-8 stroke-1 text-muted-foreground/50 animate-pulse" />
                <span className="text-xs font-semibold">No semantic relations linked yet</span>
              </div>
            ) : (
              validRelationships.map((rel) => {
                const sourceAnn = validAnnotations.find(a => a.id === rel.sourceAnnotationId)!;
                const targetAnn = validAnnotations.find(a => a.id === rel.targetAnnotationId)!;

                return (
                  <RelationCard key={rel.relationshipId}>
                    <RelationInfo>
                      <RelationRow>
                        <SourceEntityWrapper>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <EntitySpan $type={sourceAnn.label}>
                                {sourceAnn.text}
                              </EntitySpan>
                            </TooltipTrigger>
                            <TooltipContent side="top" align="end" className="p-2 border bg-popover text-popover-foreground rounded-lg shadow-lg">
                              <div className="flex flex-col gap-0.5 max-w-[220px]">
                                <span className="font-bold text-[9px] uppercase text-zinc-400 tracking-wider">{sourceAnn.label}</span>
                                <span className="font-semibold text-xs leading-normal">{sourceAnn.text}</span>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </SourceEntityWrapper>

                        <RelationLinkWrapper>
                          <RelationBadge $type={rel.relationType}>{rel.relationType.replace('_', ' ')}</RelationBadge>
                          <RelationArrowLine />
                        </RelationLinkWrapper>

                        <TargetEntityWrapper>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <EntitySpan $type={targetAnn.label}>
                                {targetAnn.text}
                              </EntitySpan>
                            </TooltipTrigger>
                            <TooltipContent side="top" align="start" className="p-2 border bg-popover text-popover-foreground rounded-lg shadow-lg">
                              <div className="flex flex-col gap-0.5 max-w-[220px]">
                                <span className="font-bold text-[9px] uppercase text-zinc-400 tracking-wider">{targetAnn.label}</span>
                                <span className="font-semibold text-xs leading-normal">{targetAnn.text}</span>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </TargetEntityWrapper>
                      </RelationRow>

                      {rel.confidence && (
                        <ConfidenceRow>
                          <ConfidenceDot $value={rel.confidence} />
                          Confidence: {Math.round(rel.confidence * 100)}%
                        </ConfidenceRow>
                      )}
                    </RelationInfo>

                    <DeleteButton
                      onClick={() => onDeleteRelationship?.(rel.relationshipId)}
                      title="Delete link"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </DeleteButton>
                  </RelationCard>
                );
              })
            )}
          </div>
        </TooltipProvider>
      </RelationshipsScrollContainer>
    </>
  );
}
