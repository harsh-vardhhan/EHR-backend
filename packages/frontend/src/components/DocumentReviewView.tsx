import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Keyboard,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import type { Annotation, Label, Relationship } from '../types';
import { useDocument } from '../hooks/queries/useDocuments';
import { useAnnotations } from '../hooks/queries/useAnnotations';
import { useRelationships } from '../hooks/queries/useRelationships';
import { useTextSelection } from '../hooks/useTextSelection';
import { useReviewShortcuts } from '../hooks/useReviewShortcuts';
import { DocumentViewer } from './DocumentViewer';
import { LabelPicker } from './LabelPicker';
import { SuggestionsSidebar } from './SuggestionsSidebar';
import { SessionMetrics } from './SessionMetrics';
import { AuditTrailPanel } from './AuditTrailPanel';
import { ClinicianAuthBadge } from './ClinicianAuthBadge';
import { ThemeToggle } from './ThemeToggle';
import { ErrorBoundary } from './ErrorBoundary';
import { Button } from './ui/button';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from './ui/drawer';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Skeleton } from './ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { useAuth } from '../context/useAuth';
import { toast } from './ui/toast';
import { ANNOTATION_STATUS } from '../constants/status';

interface Props {
  documentId: string;
  onBack: () => void;
}

const SHORTCUTS = [
  { key: 'j / k', label: 'Next / previous entity' },
  { key: 'a', label: 'Accept active suggestion' },
  { key: 'r', label: 'Reject active suggestion' },
  { key: 'u', label: 'Undo active decision' },
  { key: 'm', label: 'Toggle metrics & audit sidebar' },
  { key: '[', label: 'Toggle entities sidebar' },
  { key: 'Esc', label: 'Clear active selection' },
];

export function DocumentReviewView({ documentId, onBack }: Props) {
  const [activeAnnotationId, setActiveAnnotationId] = useState<string | null>(null);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [activeRightTab, setActiveRightTab] = useState<'metrics' | 'audit'>('metrics');
  const [mobileInsightsOpen, setMobileInsightsOpen] = useState(false);
  const [mobileEntitiesOpen, setMobileEntitiesOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const { selection, setSelection } = useTextSelection(containerRef);

  const { data: serverDocument, isError, error } = useDocument(documentId);
  const {
    createAnnotation: serverCreateAnnotation,
    updateAnnotation: serverUpdateAnnotation,
  } = useAnnotations(documentId);
  const {
    createRelationship: serverCreateRelationship,
    deleteRelationship: serverDeleteRelationship,
  } = useRelationships(documentId);

  const document = serverDocument;
  const annotations = useMemo(() => document?.annotations || [], [document?.annotations]);
  const relationships: Relationship[] = useMemo(
    () => document?.relationships || [],
    [document?.relationships],
  );

  const sortedValidAnnotations = useMemo(
    () =>
      annotations
        .filter((a) => a.status !== ANNOTATION_STATUS.REJECTED)
        .sort((a, b) => a.startOffset - b.startOffset),
    [annotations],
  );

  const reviewStats = useMemo(() => {
    const total = annotations.length;
    const reviewed = annotations.filter((a) => a.status !== ANNOTATION_STATUS.SUGGESTED).length;
    const pct = total > 0 ? Math.round((reviewed / total) * 100) : 0;
    return { total, reviewed, pct };
  }, [annotations]);

  const { isAuthenticated, openAuthModal } = useAuth();

  const handleUpdateAnnotation = useCallback(
    (id: string, updates: Partial<Annotation>) => {
      if (updates.status !== undefined && !isAuthenticated) {
        toast.error('Clinician sign-in required to approve or decline clinical annotations.');
        openAuthModal();
        return;
      }
      serverUpdateAnnotation({ id, updates });
    },
    [isAuthenticated, openAuthModal, serverUpdateAnnotation],
  );

  const handleSelectLabel = (label: Label) => {
    if (!selection || !document) return;

    const isDuplicate = annotations.some(
      (ann) =>
        ann.startOffset === selection.startOffset &&
        ann.endOffset === selection.endOffset &&
        ann.label === label,
    );

    if (!isDuplicate) {
      serverCreateAnnotation({
        documentId: document.id,
        text: selection.text,
        label,
        startOffset: selection.startOffset,
        endOffset: selection.endOffset,
        source: 'human',
        status: 'accepted',
        assertion: 'positive',
      });
    }

    setSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const focusAnnotation = useCallback((id: string) => {
    setActiveAnnotationId(id);
    const el = window.document.getElementById(`ann-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setMobileEntitiesOpen(false);
  }, []);

  const stepEntity = useCallback(
    (delta: 1 | -1) => {
      if (sortedValidAnnotations.length === 0) return;
      const idx = sortedValidAnnotations.findIndex((a) => a.id === activeAnnotationId);
      const nextIdx =
        idx === -1
          ? delta === 1
            ? 0
            : sortedValidAnnotations.length - 1
          : (idx + delta + sortedValidAnnotations.length) % sortedValidAnnotations.length;
      focusAnnotation(sortedValidAnnotations[nextIdx].id);
    },
    [activeAnnotationId, focusAnnotation, sortedValidAnnotations],
  );

  const activeAnnotation = useMemo(
    () => annotations.find((a) => a.id === activeAnnotationId) || null,
    [annotations, activeAnnotationId],
  );

  const shortcutHandlers = useMemo(
    () => ({
      onNext: () => stepEntity(1),
      onPrev: () => stepEntity(-1),
      onAccept: () => {
        if (activeAnnotation && activeAnnotation.status === ANNOTATION_STATUS.SUGGESTED) {
          handleUpdateAnnotation(activeAnnotation.id, { status: ANNOTATION_STATUS.ACCEPTED });
        }
      },
      onReject: () => {
        if (activeAnnotation && activeAnnotation.status === ANNOTATION_STATUS.SUGGESTED) {
          handleUpdateAnnotation(activeAnnotation.id, { status: ANNOTATION_STATUS.REJECTED });
        }
      },
      onUndo: () => {
        if (
          activeAnnotation &&
          (activeAnnotation.status === ANNOTATION_STATUS.ACCEPTED ||
            activeAnnotation.status === ANNOTATION_STATUS.REJECTED)
        ) {
          handleUpdateAnnotation(activeAnnotation.id, { status: ANNOTATION_STATUS.SUGGESTED });
        }
      },
      onToggleRightDrawer: () => setRightCollapsed((prev) => !prev),
      onToggleLeftSidebar: () => setLeftCollapsed((prev) => !prev),
      onEscape: () => {
        setActiveAnnotationId(null);
        setSelection(null);
      },
    }),
    [activeAnnotation, handleUpdateAnnotation, setSelection, stepEntity],
  );

  useReviewShortcuts(shortcutHandlers);

  const handleCreateRelationship = (sourceId: string, targetId: string, type: string) =>
    serverCreateRelationship({
      documentId,
      sourceAnnotationId: sourceId,
      targetAnnotationId: targetId,
      relationType: type,
    });

  const handleDeleteRelationship = (relId: string) =>
    serverDeleteRelationship({ id: relId });

  if (isError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="flex flex-col items-center text-center p-8 max-w-md bg-card rounded-xl border border-border">
          <div className="mb-4 p-3 bg-destructive/10 text-destructive rounded-full">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-semibold mb-1.5">Document not found</h2>
          <p className="text-muted-foreground text-sm mb-6">
            {error?.message || 'The clinical note could not be loaded.'}
          </p>
          <Button size="sm" onClick={onBack}>
            Back to Documents
          </Button>
        </div>
      </div>
    );
  }

  if (!document || !document.text) {
    return (
      <div className="h-screen bg-background flex flex-col">
        <div className="h-12 border-b border-border px-4 flex items-center justify-between">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-7 w-32" />
        </div>
        <div className="flex-1 flex overflow-hidden">
          <div className="hidden lg:block w-80 border-r border-border p-4 space-y-3">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
          <div className="flex-1 p-10 max-w-3xl mx-auto space-y-4">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="h-screen bg-background flex flex-col overflow-hidden">
        {/* Slim Unified Review Header */}
        <header className="h-12 shrink-0 border-b border-border bg-background/90 backdrop-blur-md px-3 sm:px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="h-8 px-2 gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Documents</span>
            </Button>
            <div className="h-4 w-px bg-border hidden sm:block" />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLeftCollapsed((p) => !p)}
              className="hidden lg:inline-flex h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
              title="Toggle entities sidebar ([)"
            >
              {leftCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </Button>
            <h1 className="text-sm font-semibold text-foreground truncate">
              {document.title || document.id}
            </h1>
            {document.category && (
              <span className="hidden md:inline-flex items-center rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground shrink-0">
                {document.category}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Compact Review Progress */}
            <div className="hidden sm:flex items-center gap-2 mr-1">
              <div className="w-20 h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${reviewStats.pct}%` }}
                />
              </div>
              <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                {reviewStats.reviewed}/{reviewStats.total}
              </span>
            </div>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="hidden md:inline-flex h-8 w-8 text-muted-foreground hover:text-foreground"
                  title="Keyboard shortcuts"
                >
                  <Keyboard className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Keyboard Shortcuts
                </p>
                <ul className="space-y-1.5">
                  {SHORTCUTS.map((s) => (
                    <li key={s.key} className="flex items-center justify-between text-xs gap-3">
                      <span className="text-muted-foreground">{s.label}</span>
                      <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-border bg-muted text-foreground shrink-0">
                        {s.key}
                      </kbd>
                    </li>
                  ))}
                </ul>
              </PopoverContent>
            </Popover>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setMobileEntitiesOpen(true)}
              className="lg:hidden h-8 px-2.5 text-xs gap-1.5"
            >
              Entities
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setMobileInsightsOpen(true)}
              className="lg:hidden h-8 px-2.5 text-xs gap-1.5"
              title="Metrics & Audit Log"
            >
              <BarChart3 className="h-3.5 w-3.5" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setRightCollapsed((p) => !p)}
              className="hidden lg:inline-flex h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
              title="Toggle insights sidebar (m)"
            >
              {rightCollapsed ? (
                <PanelRightOpen className="h-4 w-4" />
              ) : (
                <PanelRightClose className="h-4 w-4" />
              )}
            </Button>

            <ThemeToggle />
            <ClinicianAuthBadge />
          </div>
        </header>

        {/* Main Workspace: Left Sidebar + Wide Clinical Note Canvas */}
        <div className="flex-1 flex overflow-hidden">
          {!leftCollapsed && (
            <aside className="hidden lg:flex w-80 xl:w-[340px] shrink-0 border-r border-border bg-card/50 flex-col overflow-hidden">
              <SuggestionsSidebar
                annotations={annotations}
                activeAnnotationId={activeAnnotationId}
                onUpdate={handleUpdateAnnotation}
                onChipClick={focusAnnotation}
                relationships={relationships}
                onCreateRelationship={handleCreateRelationship}
                onDeleteRelationship={handleDeleteRelationship}
              />
            </aside>
          )}

          <main className="flex-1 overflow-y-auto bg-background">
            <DocumentViewer
              title={document.title || document.id}
              category={document.category}
              text={document.text}
              annotations={annotations}
              relationships={relationships}
              containerRef={containerRef}
              activeAnnotationId={activeAnnotationId}
              onSelectAnnotation={focusAnnotation}
              onUpdate={handleUpdateAnnotation}
            />

            {selection?.position && (
              <LabelPicker
                position={selection.position}
                onSelect={handleSelectLabel}
                onClose={() => setSelection(null)}
              />
            )}
          </main>

          {/* Persistent Desktop Right Sidebar (Metrics & WORM Audit Log) */}
          {!rightCollapsed && (
            <aside className="hidden lg:flex w-80 xl:w-[320px] shrink-0 border-l border-border bg-card/50 flex-col overflow-hidden">
              <div className="grid grid-cols-2 border-b border-border shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveRightTab('metrics')}
                  className={`py-2.5 text-xs font-medium border-b-2 transition-colors ${
                    activeRightTab === 'metrics'
                      ? 'border-primary text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Metrics
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRightTab('audit')}
                  className={`py-2.5 text-xs font-medium border-b-2 transition-colors ${
                    activeRightTab === 'audit'
                      ? 'border-primary text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Audit Log
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                {activeRightTab === 'metrics' ? (
                  <SessionMetrics annotations={annotations} />
                ) : (
                  <AuditTrailPanel documentId={document.id} />
                )}
              </div>
            </aside>
          )}
        </div>

        {/* Mobile Entities Drawer */}
        <Drawer open={mobileEntitiesOpen} onOpenChange={setMobileEntitiesOpen}>
          <DrawerContent side="left" className="p-0 flex flex-col h-full w-full sm:max-w-sm">
            <DrawerHeader className="px-4 py-3 border-b border-border">
              <DrawerTitle className="text-sm font-semibold">Entities &amp; Relationships</DrawerTitle>
            </DrawerHeader>
            <div className="flex-1 overflow-hidden">
              <SuggestionsSidebar
                annotations={annotations}
                activeAnnotationId={activeAnnotationId}
                onUpdate={handleUpdateAnnotation}
                onChipClick={focusAnnotation}
                relationships={relationships}
                onCreateRelationship={handleCreateRelationship}
                onDeleteRelationship={handleDeleteRelationship}
              />
            </div>
          </DrawerContent>
        </Drawer>

        {/* Mobile Insights Drawer (Metrics + WORM Audit Log) */}
        <Drawer open={mobileInsightsOpen} onOpenChange={setMobileInsightsOpen}>
          <DrawerContent side="right" className="p-0 flex flex-col h-full w-full sm:max-w-md">
            <DrawerHeader className="px-4 py-3 border-b border-border">
              <DrawerTitle className="text-sm font-semibold">Insights &amp; Compliance</DrawerTitle>
            </DrawerHeader>
            <Tabs defaultValue="metrics" className="flex-1 flex flex-col overflow-hidden">
              <div className="px-4 pt-3">
                <TabsList className="grid grid-cols-2 w-full h-9">
                  <TabsTrigger value="metrics" className="text-xs">Metrics</TabsTrigger>
                  <TabsTrigger value="audit" className="text-xs">Audit Log</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="metrics" className="flex-1 overflow-y-auto mt-0">
                <SessionMetrics annotations={annotations} />
              </TabsContent>
              <TabsContent value="audit" className="flex-1 overflow-y-auto mt-0">
                <AuditTrailPanel documentId={document.id} />
              </TabsContent>
            </Tabs>
          </DrawerContent>
        </Drawer>
      </div>
    </ErrorBoundary>
  );
}
