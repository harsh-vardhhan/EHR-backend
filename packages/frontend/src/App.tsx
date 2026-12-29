import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useParams } from 'react-router-dom';
import { ThemeProvider } from 'styled-components';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Toaster } from './components/ui/toast';
import { AuthProvider } from './context/AuthContext';
import { AppThemeProvider } from './context/theme-context';
import { useAppTheme } from './context/useAppTheme';
import { ClinicianLoginDialog } from './components/ClinicianLoginDialog';
import { Skeleton } from './components/ui/skeleton';
import './index.css';

const DocumentListView = lazy(() =>
  import('./components/DocumentListView').then((module) => ({
    default: module.DocumentListView,
  })),
);
const DocumentReviewView = lazy(() =>
  import('./components/DocumentReviewView').then((module) => ({
    default: module.DocumentReviewView,
  })),
);

function LoadingFallback() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="h-14 border-b border-border px-6 flex items-center justify-between">
        <Skeleton className="h-5 w-36" />
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-8 w-8" />
        </div>
      </div>
      <div className="max-w-6xl w-full mx-auto px-6 py-8 space-y-4">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    </div>
  );
}

function DocumentReviewWrapper() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  if (!id) return null;

  return <DocumentReviewView documentId={id} onBack={() => navigate('/')} />;
}

function DocumentListWrapper() {
  const navigate = useNavigate();
  return <DocumentListView onSelectDocument={(id) => navigate(`/document/${id}`)} />;
}

// Keep a lightweight ThemeProvider only for any legacy styled child (e.g. RelationshipsPanel/SessionMetrics)
function LegacyStyledThemeBridge({ children }: { children: React.ReactNode }) {
  const { isDarkMode } = useAppTheme();
  const themeConfig = {
    colorPrimary: '#6366f1',
    colorPrimaryHover: '#4f46e5',
    borderRadius: 10,
    colorBorderSecondary: isDarkMode ? '#27272a' : '#e4e4e7',
    colorBorder: isDarkMode ? '#3f3f46' : '#d4d4d8',
    colorBgBase: isDarkMode ? '#09090b' : '#ffffff',
    colorBgContainer: isDarkMode ? '#111114' : '#ffffff',
    colorBgLayout: isDarkMode ? '#09090b' : '#fafafa',
    colorText: isDarkMode ? '#f4f4f5' : '#09090b',
    colorTextBase: isDarkMode ? '#f4f4f5' : '#09090b',
    colorTextSecondary: isDarkMode ? '#a1a1aa' : '#71717a',
    colorTextTertiary: isDarkMode ? '#71717a' : '#a1a1aa',
    colorTextDescription: isDarkMode ? '#a1a1aa' : '#71717a',
    colorSuccess: '#10b981',
    colorError: '#ef4444',
    colorBgTextHover: isDarkMode ? '#27272a' : '#f4f4f5',
    fontFamily:
      "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  };
  return <ThemeProvider theme={themeConfig}>{children}</ThemeProvider>;
}

export default function App() {
  return (
    <AppThemeProvider>
      <AuthProvider>
        <LegacyStyledThemeBridge>
          <div className="min-h-screen bg-background text-foreground">
            <ErrorBoundary>
              <BrowserRouter>
                <Suspense fallback={<LoadingFallback />}>
                  <Routes>
                    <Route path="/" element={<DocumentListWrapper />} />
                    <Route path="/document/:id" element={<DocumentReviewWrapper />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </ErrorBoundary>
            <ClinicianLoginDialog />
            <Toaster />
          </div>
        </LegacyStyledThemeBridge>
      </AuthProvider>
    </AppThemeProvider>
  );
}
