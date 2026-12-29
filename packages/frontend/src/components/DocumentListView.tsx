import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useDocuments } from '../hooks/queries/useDocuments';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Skeleton } from './ui/skeleton';
import { toast } from './ui/toast';
import { generateFhirResource } from '../lib/fhir';
import { DocumentBrowseTab } from './DocumentBrowseTab';
import { CohortQueryTab } from './CohortQueryTab';
import { ClinicianAuthBadge } from './ClinicianAuthBadge';
import { ThemeToggle } from './ThemeToggle';
import type { Annotation, Document } from '../types';
import { cn } from '../lib/utils';

interface Props {
  onSelectDocument: (id: string) => void;
}

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'ready_for_review', label: 'Ready' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'reviewed', label: 'Reviewed' },
] as const;

export function DocumentListView({ onSelectDocument }: Props) {
  const navigate = useNavigate();
  const { data: documents = [], isLoading } = useDocuments();

  const [activeTab, setActiveTab] = useState<'browse' | 'cohort'>('browse');
  const [docSearchText, setDocSearchText] = useState('');
  const [docCategoryFilter, setDocCategoryFilter] = useState('all');
  const [docStatusFilter, setDocStatusFilter] = useState('all');
  const [categoryOpen, setCategoryOpen] = useState(false);

  const [isFhirModalOpen, setIsFhirModalOpen] = useState(false);
  const [fhirData, setFhirData] = useState('');
  const [fhirDocId, setFhirDocId] = useState('bundle');

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const doc of documents) {
      if (doc.category) unique.add(doc.category);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [documents]);

  const counts = useMemo(() => {
    let ready = 0;
    let inProgress = 0;
    let reviewed = 0;
    for (const doc of documents) {
      if (doc.status === 'reviewed') reviewed++;
      else if (doc.status === 'in_progress') inProgress++;
      else ready++;
    }
    return { total: documents.length, ready, inProgress, reviewed };
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const q = docSearchText.trim().toLowerCase();
    return documents.filter((doc) => {
      const matchesSearch =
        !q ||
        doc.id.toLowerCase().includes(q) ||
        Boolean(doc.title && doc.title.toLowerCase().includes(q));
      const matchesCategory =
        docCategoryFilter === 'all' ||
        (doc.category && doc.category.toLowerCase() === docCategoryFilter.toLowerCase());
      const matchesStatus = docStatusFilter === 'all' || doc.status === docStatusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [documents, docSearchText, docCategoryFilter, docStatusFilter]);

  const hasFilters =
    docSearchText.trim() !== '' || docCategoryFilter !== 'all' || docStatusFilter !== 'all';

  const resetFilters = () => {
    setDocSearchText('');
    setDocCategoryFilter('all');
    setDocStatusFilter('all');
  };

  const handleExportFhir = (annotations: Annotation[], doc: Document | { id: string }) => {
    const fhir = generateFhirResource(doc, annotations);
    setFhirData(JSON.stringify(fhir, null, 2));
    setFhirDocId(doc.id);
    setIsFhirModalOpen(true);
  };

  const handleDownloadFhir = () => {
    const blob = new Blob([fhirData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fhir-${fhirDocId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('FHIR Bundle downloaded');
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Compact Sticky Topbar */}
      <header className="sticky top-0 z-30 h-14 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                <Activity className="h-4 w-4" />
              </div>
              <span className="font-semibold text-sm tracking-tight text-foreground">
                EHR Clinical Hub
              </span>
            </div>

            <nav className="hidden sm:flex items-center gap-1 rounded-lg bg-muted/70 p-0.5 border border-border/60">
              <button
                type="button"
                onClick={() => setActiveTab('browse')}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors',
                  activeTab === 'browse'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <FileText className="h-3.5 w-3.5" />
                Documents
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('cohort')}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors',
                  activeTab === 'cohort'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Cohort Queries
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <ClinicianAuthBadge />
          </div>
        </div>
      </header>

      {/* Mobile Tab Switcher */}
      <div className="sm:hidden border-b border-border px-4 py-2 flex gap-1 bg-muted/30">
        <button
          type="button"
          onClick={() => setActiveTab('browse')}
          className={cn(
            'flex-1 flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
            activeTab === 'browse'
              ? 'bg-background text-foreground border border-border shadow-sm'
              : 'text-muted-foreground',
          )}
        >
          <FileText className="h-3.5 w-3.5" />
          Documents
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('cohort')}
          className={cn(
            'flex-1 flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
            activeTab === 'cohort'
              ? 'bg-background text-foreground border border-border shadow-sm'
              : 'text-muted-foreground',
          )}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Cohort
        </button>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {activeTab === 'browse' ? (
          <>
            {/* Summary Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { key: 'all', label: 'Total Notes', value: counts.total, tone: 'text-foreground' },
                {
                  key: 'ready_for_review',
                  label: 'Ready',
                  value: counts.ready,
                  tone: 'text-blue-600 dark:text-blue-400',
                },
                {
                  key: 'in_progress',
                  label: 'In Progress',
                  value: counts.inProgress,
                  tone: 'text-amber-600 dark:text-amber-400',
                },
                {
                  key: 'reviewed',
                  label: 'Reviewed',
                  value: counts.reviewed,
                  tone: 'text-emerald-600 dark:text-emerald-400',
                },
              ].map((stat) => {
                const isSelected = docStatusFilter === stat.key;
                return (
                  <button
                    key={stat.key}
                    type="button"
                    onClick={() =>
                      setDocStatusFilter((prev) => (prev === stat.key ? 'all' : stat.key))
                    }
                    className={cn(
                      'text-left rounded-xl border px-4 py-3 transition-colors',
                      isSelected
                        ? 'border-primary/40 bg-primary/[0.04]'
                        : 'border-border bg-card hover:bg-muted/40',
                    )}
                  >
                    <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {stat.label}
                    </div>
                    <div className={cn('mt-1 text-2xl font-semibold tabular-nums', stat.tone)}>
                      {isLoading ? <Skeleton className="h-7 w-10 mt-1" /> : stat.value}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search notes by title or ID..."
                  value={docSearchText}
                  onChange={(e) => setDocSearchText(e.target.value)}
                  className="w-full h-9 pl-9 pr-8 rounded-lg border border-input bg-background text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary/50 transition-colors"
                />
                {docSearchText && (
                  <button
                    type="button"
                    onClick={() => setDocSearchText('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 justify-between gap-2 text-xs font-medium min-w-[155px]"
                  >
                    <span className="truncate">
                      {docCategoryFilter === 'all' ? 'All Categories' : docCategoryFilter}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-48 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDocCategoryFilter('all');
                      setCategoryOpen(false);
                    }}
                    className={cn(
                      'w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors',
                      docCategoryFilter === 'all'
                        ? 'bg-muted font-medium text-foreground'
                        : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                    )}
                  >
                    All Categories
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setDocCategoryFilter(cat);
                        setCategoryOpen(false);
                      }}
                      className={cn(
                        'w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors',
                        docCategoryFilter === cat
                          ? 'bg-muted font-medium text-foreground'
                          : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </PopoverContent>
              </Popover>

              <div className="inline-flex items-center rounded-lg border border-border bg-muted/50 p-0.5 self-start sm:self-auto">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDocStatusFilter(opt.value)}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap',
                      docStatusFilter === opt.value
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Table */}
            <DocumentBrowseTab
              filteredDocuments={filteredDocuments}
              isLoading={isLoading}
              hasFilters={hasFilters}
              onResetFilters={resetFilters}
              onSelectDocument={onSelectDocument}
            />
          </>
        ) : (
          <CohortQueryTab
            documents={documents}
            onNavigateToDocument={(id) => navigate(`/document/${id}`)}
            onExportFhir={handleExportFhir}
          />
        )}
      </main>

      {/* FHIR Export Modal */}
      <Dialog open={isFhirModalOpen} onOpenChange={setIsFhirModalOpen}>
        <DialogContent className="max-w-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">FHIR Bundle JSON Export</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            US Core Condition &amp; MedicationStatement resources for document{' '}
            <span className="font-mono text-foreground">{fhirDocId}</span>.
          </p>
          <pre className="mt-2 rounded-lg border border-border bg-zinc-950 text-emerald-300 p-4 max-h-96 overflow-y-auto text-xs font-mono leading-relaxed">
            {fhirData}
          </pre>
          <DialogFooter className="mt-3 gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsFhirModalOpen(false)}>
              Close
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleDownloadFhir}>
              <Download className="h-3.5 w-3.5" />
              Download .json
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => {
                navigator.clipboard.writeText(fhirData);
                toast.success('FHIR Bundle copied to clipboard');
                setIsFhirModalOpen(false);
              }}
            >
              <Copy className="h-3.5 w-3.5" />
              Copy JSON
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
