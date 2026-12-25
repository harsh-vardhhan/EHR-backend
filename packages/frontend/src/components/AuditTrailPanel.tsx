import { useAuditLogs } from '../hooks/queries/useAuditLogs';
import {
  ShieldAlert,
  Database,
  Sparkles,
  CheckCircle2,
  XCircle,
  PlusCircle,
  Edit,
  Clock,
} from 'lucide-react';
import {
  PanelContainer,
  Header,
  TitleSection,
  TitleRow,
  ShieldIcon,
  TitleText,
  WORMHeaderBadge,
  PulsingDot,
  RefreshButton,
  RefreshIcon,
  LogsList,
  LoadingState,
  EmptyState,
  EmptyTitle,
  EmptyDesc,
  Timeline,
  TimelineConnector,
  TimelineIconWrapper,
  IconWrapper,
  TimelineCard,
  TimelineItem,
  CardHeader,
  EventTime,
  WormLockIcon,
  EventBadge,
  EventDesc,
} from './AuditTrailPanel.styles';

interface Props {
  documentId: string;
}

function getEventIcon(actionType: string) {
  switch (actionType) {
    case 'INGESTION_COMPLETED':
      return <IconWrapper $color="#3b82f6" $bg="rgba(59, 130, 246, 0.1)"><Database className="h-4 w-4" /></IconWrapper>;
    case 'LLM_EXTRACTION_SUCCESS':
      return <IconWrapper $color="#a855f7" $bg="rgba(168, 85, 247, 0.1)"><Sparkles className="h-4 w-4" /></IconWrapper>;
    case 'ANNOTATION_ACCEPTED':
      return <IconWrapper $color="#10b981" $bg="rgba(16, 185, 129, 0.1)"><CheckCircle2 className="h-4 w-4" /></IconWrapper>;
    case 'ANNOTATION_REJECTED':
      return <IconWrapper $color="#ef4444" $bg="rgba(239, 68, 68, 0.1)"><XCircle className="h-4 w-4" /></IconWrapper>;
    case 'ANNOTATION_CREATED':
      return <IconWrapper $color="#2563eb" $bg="rgba(37, 99, 235, 0.1)"><PlusCircle className="h-4 w-4" /></IconWrapper>;
    case 'ANNOTATION_UPDATED':
    case 'ANNOTATION_CORRECTED':
      return <IconWrapper $color="#d97706" $bg="rgba(217, 119, 6, 0.1)"><Edit className="h-4 w-4" /></IconWrapper>;
    default:
      return <IconWrapper $color="#6b7280" $bg="rgba(107, 114, 128, 0.1)"><Clock className="h-4 w-4" /></IconWrapper>;
  }
}

function formatTime(isoString: string) {
  try {
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatDate(isoString: string) {
  try {
    return new Date(isoString).toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function formatActionType(action: string) {
  if (action.startsWith('LLM_')) {
    return 'LLM ' + action.slice(4).replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  }
  return action.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

export function AuditTrailPanel({ documentId }: Props) {
  const { data: logs, isLoading, error, refetch, isRefetching } = useAuditLogs(documentId);

  if (documentId === 'preview') {
    return (
      <PanelContainer>
        <EmptyState>
          <ShieldAlert className="h-8 w-8 text-muted-foreground stroke-1 mb-2" />
          <EmptyTitle>Sandbox Preview Mode</EmptyTitle>
          <EmptyDesc>Compliance auditing and S3 WORM streaming are disabled for stateless preview notes.</EmptyDesc>
        </EmptyState>
      </PanelContainer>
    );
  }

  if (isLoading) {
    return (
      <PanelContainer>
        <LoadingState>
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="text-sm font-medium text-muted-foreground mt-2">Loading audit trail...</span>
        </LoadingState>
      </PanelContainer>
    );
  }

  if (error) {
    return (
      <PanelContainer>
        <EmptyState>
          <ShieldAlert className="h-8 w-8 text-destructive stroke-1 mb-2" />
          <EmptyTitle>Audit Fetch Failed</EmptyTitle>
          <EmptyDesc>{error.message || 'Could not connect to the audit API.'}</EmptyDesc>
        </EmptyState>
      </PanelContainer>
    );
  }

  return (
    <PanelContainer>
      <Header>
        <TitleSection>
          <TitleRow>
            <ShieldIcon />
            <TitleText>Compliance Audit Trail</TitleText>
          </TitleRow>
          <WORMHeaderBadge>
            <PulsingDot />
            <span>S3 WORM Secured</span>
          </WORMHeaderBadge>
        </TitleSection>
        <RefreshButton onClick={() => refetch()} disabled={isRefetching} title="Refresh Logs">
          <RefreshIcon className={isRefetching ? 'animate-spin' : ''} />
        </RefreshButton>
      </Header>

      <LogsList>
        {!logs || logs.length === 0 ? (
          <EmptyState>
            <Clock className="h-8 w-8 text-muted-foreground stroke-1 mb-2" />
            <EmptyTitle>No logs recorded</EmptyTitle>
            <EmptyDesc>There are no audit events recorded for this note yet.</EmptyDesc>
          </EmptyState>
        ) : (
          <Timeline>
            {logs.map((log, idx) => (
              <TimelineItem key={log.logId || idx}>
                <TimelineConnector $isLast={idx === logs.length - 1} />
                <TimelineIconWrapper>
                  {getEventIcon(log.actionType)}
                </TimelineIconWrapper>
                <TimelineCard>
                  <CardHeader>
                    <EventBadge $type={log.actionType}>{formatActionType(log.actionType)}</EventBadge>
                    <span title="Immutably logged and WORM verified">
                      <WormLockIcon />
                    </span>
                  </CardHeader>
                  <EventDesc>{log.description}</EventDesc>
                  <EventTime>{formatTime(log.createdAt)} • {formatDate(log.createdAt)}</EventTime>
                </TimelineCard>
              </TimelineItem>
            ))}
          </Timeline>
        )}
      </LogsList>
    </PanelContainer>
  );
}
