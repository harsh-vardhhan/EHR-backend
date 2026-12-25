import { useState } from 'react';
import type { Annotation, Relationship } from '../types';
import { AnnotationChip } from './AnnotationChip';
import { RelationshipsPanel } from './RelationshipsPanel';
import { Button } from './ui/button';
import { ArrowLeft, Tags, Inbox, Link2 } from 'lucide-react';
import {
  SidebarContainer,
  BackButtonWrapper,
  TabsHeader,
  TabButton,
  ContentWrapper,
  HeaderSection,
  HeaderText,
  ChipList,
  StyledTagsIcon,
  CountText,
  ChipWrapper,
} from './SuggestionsSidebar.styles';

interface Props {
  annotations: Annotation[];
  onUpdate: (id: string, updates: Partial<Annotation>) => void;
  onChipClick: (id: string) => void;
  onBack: () => void;
  showBackButton?: boolean;
  relationships?: Relationship[];
  onCreateRelationship?: (sourceId: string, targetId: string, type: string) => void;
  onDeleteRelationship?: (relationshipId: string) => void;
}

export function SuggestionsSidebar({
  annotations,
  onUpdate,
  onChipClick,
  onBack,
  showBackButton = true,
  relationships = [],
  onCreateRelationship,
  onDeleteRelationship,
}: Props) {
  const [activeTab, setActiveTab] = useState<'annotations' | 'relationships'>('annotations');

  // Filter annotations to only those that are accepted/suggested/corrected (not rejected)
  const validAnnotations = annotations.filter(ann => ann.status !== 'rejected');

  // Filter relationships to only those where both source and target annotations are valid and exist
  const validRelationships = relationships.filter(rel => {
    const sourceAnn = validAnnotations.find(a => a.id === rel.sourceAnnotationId);
    const targetAnn = validAnnotations.find(a => a.id === rel.targetAnnotationId);
    return !!(sourceAnn && targetAnn);
  });

  return (
    <SidebarContainer>
      {showBackButton && (
        <BackButtonWrapper>
          <Button
            variant="ghost"
            onClick={onBack}
            className="w-full justify-start gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Documents
          </Button>
        </BackButtonWrapper>
      )}

      <TabsHeader>
        <TabButton
          $active={activeTab === 'annotations'}
          onClick={() => setActiveTab('annotations')}
        >
          <Tags className="h-3.5 w-3.5" />
          Annotations
        </TabButton>
        <TabButton
          $active={activeTab === 'relationships'}
          onClick={() => setActiveTab('relationships')}
        >
          <Link2 className="h-3.5 w-3.5" />
          Relationships
        </TabButton>
      </TabsHeader>

      <ContentWrapper>
        {activeTab === 'annotations' ? (
          <>
            <HeaderSection>
              <div className="flex items-center gap-2">
                <StyledTagsIcon />
                <HeaderText>Clinical Entities</HeaderText>
              </div>
              <CountText>{validAnnotations.length}</CountText>
            </HeaderSection>

            <ChipList>
              {validAnnotations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground gap-3">
                  <Inbox className="h-8 w-8 stroke-1" />
                  <span className="text-sm font-medium">No entities yet</span>
                </div>
              ) : (
                [...validAnnotations]
                  .sort((a, b) => a.startOffset - b.startOffset)
                  .map((ann) => (
                    <ChipWrapper key={ann.id}>
                      <AnnotationChip
                        annotation={ann}
                        onUpdate={(updates) => onUpdate(ann.id, updates)}
                        onClick={() => onChipClick(ann.id)}
                      />
                    </ChipWrapper>
                  ))
              )}
            </ChipList>
          </>
        ) : (
          <RelationshipsPanel
            validAnnotations={validAnnotations}
            validRelationships={validRelationships}
            onCreateRelationship={onCreateRelationship}
            onDeleteRelationship={onDeleteRelationship}
          />
        )}
      </ContentWrapper>
    </SidebarContainer>
  );
}
