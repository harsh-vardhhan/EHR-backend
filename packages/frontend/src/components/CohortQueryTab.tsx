import { useEffect, useState } from 'react';
import { ChevronDown, Download, Search, Sparkles } from 'lucide-react';
import type { Annotation, Document } from '../types';
import { api } from '../api/annotations';
import { MEDICAL_LABELS } from '../constants/labels';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Skeleton } from './ui/skeleton';
import { toast } from './ui/toast';
import { cn } from '../lib/utils';

interface Props {
  documents: Document[];
  onNavigateToDocument: (documentId: string) => void;
  onExportFhir: (annotations: Annotation[], doc: Document | { id: string }) => void;
}

const ASSERTION_OPTIONS = [
  { value: 'all', label: 'All Assertions' },
  { value: 'positive', label: 'Positive (Confirmed)' },
  { value: 'negated', label: 'Negated (Ruled Out)' },
  { value: 'possible', label: 'Possible (Suspected)' },
] as const;

export function CohortQueryTab({ documents, onNavigateToDocument, onExportFhir }: Props) {
  const [selectedLabel, setSelectedLabel] = useState('all');
  const [selectedAssertion, setSelectedAssertion] = useState('all');
  const [searchConceptCode, setSearchConceptCode] = useState('');
  const [labelOpen, setLabelOpen] = useState(false);
  const [assertionOpen, setAssertionOpen] = useState(false);

  const [searchResults, setSearchResults] = useState<Annotation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isFilterActive, setIsFilterActive] = useState(false);

  useEffect(() => {
    const fetchSearchResults = async () => {
      const active =
        selectedLabel !== 'all' ||
        selectedAssertion !== 'all' ||
        searchConceptCode.trim() !== '';
      setIsFilterActive(active);

      if (!active) {
        setSearchResults([]);
        return;
      }

      setIsSearching(true);
      try {
        const results = await api.searchAnnotations({
          label: selectedLabel,
          assertion: selectedAssertion,
          conceptCode: searchConceptCode,
        });
        setSearchResults(results);
      } catch (err) {
        console.error('Failed to search annotations', err);
        toast.error('Search failed. Please try again.');
      } finally {
        setIsSearching(false);
      }
    };

    const timer = setTimeout(fetchSearchResults, 280);
    return () => clearTimeout(timer);
  }, [selectedLabel, selectedAssertion, searchConceptCode]);

  const clearAll = () => {
    setSelectedLabel('all');
    setSelectedAssertion('all');
    setSearchConceptCode('');
  };

  const avgConfidence = searchResults.length
    ? Math.round(
        (searchResults.reduce((acc, curr) => acc + (curr.confidence ?? 1), 0) /
          searchResults.length) *
          100,
      )
    : 0;

  return (
    <div className="space-y-4">
      {/* Filter Card */}
      <div className="rounded-xl border border-border bg-card p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1.2fr_auto] gap-3 items-end">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Entity Category
          </label>
          <Popover open={labelOpen} onOpenChange={setLabelOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="w-full h-9 justify-between text-xs">
                <span className="truncate">
                  {selectedLabel === 'all' ? 'All Categories' : selectedLabel}
                </span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-60 p-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedLabel('all');
                  setLabelOpen(false);
                }}
                className={cn(
                  'w-full text-left px-2.5 py-1.5 rounded-md text-xs',
                  selectedLabel === 'all' ? 'bg-muted font-medium' : 'hover:bg-muted/60 text-muted-foreground',
                )}
              >
                All Categories
              </button>
              {Object.values(MEDICAL_LABELS).map((cfg) => (
                <button
                  key={cfg.id}
                  type="button"
                  onClick={() => {
                    setSelectedLabel(cfg.id);
                    setLabelOpen(false);
                  }}
                  className={cn(
                    'w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between',
                    selectedLabel === cfg.id ? 'bg-muted font-medium' : 'hover:bg-muted/60 text-muted-foreground',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className={cn('h-2 w-2 rounded-full', cfg.dotClass)} />
                    {cfg.shortLabel}
                  </span>
                  <span className="text-[10px] opacity-70">{cfg.description}</span>
                </button>
              ))}
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Assertion
          </label>
          <Popover open={assertionOpen} onOpenChange={setAssertionOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="w-full h-9 justify-between text-xs">
                <span className="truncate">
                  {ASSERTION_OPTIONS.find((a) => a.value === selectedAssertion)?.label}
                </span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-56 p-1">
              {ASSERTION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setSelectedAssertion(opt.value);
                    setAssertionOpen(false);
                  }}
                  className={cn(
                    'w-full text-left px-2.5 py-1.5 rounded-md text-xs',
                    selectedAssertion === opt.value
                      ? 'bg-muted font-medium'
                      : 'hover:bg-muted/60 text-muted-foreground',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Concept Code (SNOMED / ICD-10 / RxNorm)
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="e.g. 59621000, E11.9"
              value={searchConceptCode}
              onChange={(e) => setSearchConceptCode(e.target.value)}
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-input bg-background text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary/50"
            />
          </div>
        </div>

        {isFilterActive && (
          <Button variant="ghost" size="sm" onClick={clearAll} className="h-9 text-xs text-muted-foreground hover:text-foreground">
            Clear
          </Button>
        )}
      </div>

      {/* Results */}
      {isSearching ? (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : !isFilterActive ? (
        <div className="rounded-xl border border-dashed border-border bg-card/50 py-16 px-4 text-center">
          <div className="mx-auto h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-3">
            <Sparkles className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-foreground">Query the global clinical cohort index</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Filter extracted entities by category, assertion status, or ontology concept code via DynamoDB GSI1.
          </p>
        </div>
      ) : searchResults.length === 0 ? (
        <div className="rounded-xl border border-border bg-card py-14 px-4 text-center">
          <p className="text-sm font-medium text-foreground">No matching concepts found</p>
          <Button variant="outline" size="sm" onClick={clearAll} className="mt-3">
            Reset filters
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg border border-primary/20 bg-primary/[0.04] text-xs">
            <span className="font-medium text-foreground tabular-nums">
              {searchResults.length} matched concept{searchResults.length === 1 ? '' : 's'}
            </span>
            <div className="flex items-center gap-4 text-muted-foreground tabular-nums">
              <span>
                Avg confidence <strong className="text-foreground">{avgConfidence}%</strong>
              </span>
              <button
                type="button"
                onClick={clearAll}
                className="text-primary font-medium hover:underline"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Doc ID</th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Term</th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Code</th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Category</th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Assertion</th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Conf.</th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {searchResults.map((ann) => {
                    const matchedDoc = documents.find((d) => d.id === ann.documentId);
                    const cfg = MEDICAL_LABELS[ann.label as keyof typeof MEDICAL_LABELS];
                    const assertion = ann.assertion || 'positive';
                    const assertionClass =
                      assertion === 'negated'
                        ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                        : assertion === 'possible'
                          ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20'
                          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20';

                    return (
                      <tr
                        key={ann.id}
                        onClick={() => onNavigateToDocument(ann.documentId)}
                        className="cursor-pointer hover:bg-muted/45 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {ann.documentId}
                        </td>
                        <td className="py-3 px-4 text-sm font-medium text-foreground">
                          {ann.text}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-mono text-xs text-foreground/80 bg-muted px-1.5 py-0.5 rounded">
                            {ann.conceptCode || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                              cfg?.badgeClass || 'bg-muted text-muted-foreground border-border',
                            )}
                          >
                            {cfg?.shortLabel || ann.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={cn(
                              'inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                              assertionClass,
                            )}
                          >
                            {assertion}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                          {ann.confidence !== undefined ? `${Math.round(ann.confidence * 100)}%` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div
                            className="inline-flex items-center gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => onNavigateToDocument(ann.documentId)}
                            >
                              Open
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs gap-1"
                              onClick={() => onExportFhir([ann], matchedDoc || { id: ann.documentId })}
                            >
                              <Download className="h-3.5 w-3.5" />
                              FHIR
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
