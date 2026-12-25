import styled, { keyframes } from 'styled-components';
import { RefreshCw, Lock, ShieldCheck } from 'lucide-react';

const pulse = keyframes`
  0% {
    transform: scale(0.9);
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
  }
  70% {
    transform: scale(1);
    box-shadow: 0 0 0 4px rgba(16, 185, 129, 0);
  }
  100% {
    transform: scale(0.9);
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0);
  }
`;

export const PanelContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid ${props => props.theme.colorBorderSecondary};
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(15, 15, 19, 0.85)' : 'rgba(255, 255, 255, 0.85)'} !important;
  backdrop-filter: blur(20px);
  box-shadow: 0 8px 32px ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(0, 0, 0, 0.5)' : 'rgba(0, 0, 0, 0.05)'};
  transition: all 0.3s ease;
`;

export const Header = styled.div`
  padding: 14px 20px;
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.015)'};
  border-bottom: 1px solid ${props => props.theme.colorBorderSecondary};
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

export const TitleSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

export const TitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

export const ShieldIcon = styled(ShieldCheck)`
  color: ${props => props.theme.colorSuccess};
  width: 15px;
  height: 15px;
`;

export const TitleText = styled.span`
  font-size: 11px;
  color: ${props => props.theme.colorText};
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
`;

export const WORMHeaderBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 9px;
  color: ${props => props.theme.colorSuccess};
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(16, 185, 129, 0.08)' : 'rgba(16, 185, 129, 0.05)'};
  border: 1px solid rgba(16, 185, 129, 0.15);
  padding: 2px 8px;
  border-radius: 9999px;
  font-weight: 600;
  width: fit-content;
`;

export const PulsingDot = styled.div`
  width: 5px;
  height: 5px;
  background-color: #10b981;
  border-radius: 50%;
  animation: ${pulse} 2s infinite;
`;

export const RefreshButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 6px;
  border-radius: 50%;
  color: ${props => props.theme.colorTextSecondary};
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);

  &:hover:not(:disabled) {
    color: ${props => props.theme.colorText};
    background: ${props => props.theme.colorBgTextHover};
    transform: rotate(180deg);
  }
  &:active:not(:disabled) {
    transform: scale(0.9);
  }
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export const RefreshIcon = styled(RefreshCw)`
  width: 14px;
  height: 14px;
`;

export const LogsList = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  &::-webkit-scrollbar-thumb {
    background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'};
    border-radius: 3px;
    &:hover {
      background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)'};
    }
  }
`;

export const LoadingState = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 40px;
`;

export const EmptyState = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  height: 100%;
  padding: 40px;
`;

export const EmptyTitle = styled.h4`
  font-size: 14px;
  font-weight: 600;
  color: ${props => props.theme.colorText};
  margin-top: 8px;
  margin-bottom: 4px;
`;

export const EmptyDesc = styled.p`
  font-size: 12px;
  color: ${props => props.theme.colorTextSecondary};
  max-width: 220px;
  line-height: 1.5;
`;

export const Timeline = styled.div`
  display: flex;
  flex-direction: column;
`;

export const TimelineConnector = styled.div<{ $isLast: boolean }>`
  position: absolute;
  left: 16px;
  top: 32px;
  bottom: -14px;
  width: 2px;
  background: ${props => props.$isLast ? 'transparent' : props.theme.colorBorderSecondary};
  transition: background-color 0.2s ease;
`;

export const TimelineIconWrapper = styled.div`
  z-index: 10;
  flex-shrink: 0;
`;

export const IconWrapper = styled.div<{ $color: string; $bg: string }>`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: ${props => props.$color};
  background: ${props => props.$bg};
  border: 1.5px solid ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)'};
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.02);
`;

export const TimelineCard = styled.div`
  margin-left: 12px;
  flex: 1;
  display: flex;
  flex-direction: column;
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.015)' : 'rgba(0, 0, 0, 0.015)'};
  border: 1px solid ${props => props.theme.colorBorderSecondary};
  border-radius: 10px;
  padding: 8px 10px;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  cursor: default;

  &:hover {
    border-color: ${props => props.theme.colorPrimary}50;
    background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(99, 102, 241, 0.04)' : 'rgba(99, 102, 241, 0.02)'};
    transform: translateY(-1px);
    box-shadow: 0 4px 12px ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(0, 0, 0, 0.15)' : 'rgba(99, 102, 241, 0.04)'};
  }
`;

export const TimelineItem = styled.div`
  display: flex;
  position: relative;
  margin-bottom: 14px;

  &:last-child {
    margin-bottom: 4px;
  }

  &:hover ${IconWrapper} {
    transform: scale(1.06);
    border-color: currentColor;
    box-shadow: 0 0 10px rgba(99, 102, 241, 0.15);
  }

  &:hover ${TimelineConnector} {
    background: ${props => props.theme.colorBorder};
  }
`;

export const CardHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
`;

export const EventTime = styled.span`
  font-size: 9.5px;
  font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
  color: ${props => props.theme.colorTextSecondary};
  font-weight: 500;
  margin-top: 4px;
  align-self: flex-end;
`;

export const WormLockIcon = styled(Lock)`
  width: 9px;
  height: 9px;
  opacity: 0.65;
  color: ${props => props.theme.colorTextSecondary};
`;

export const EventBadge = styled.span<{ $type: string }>`
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.03em;
  padding: 1.5px 5px;
  border-radius: 4px;
  white-space: nowrap;

  ${props => {
    switch (props.$type) {
      case 'INGESTION_COMPLETED':
        return `
          color: #3b82f6;
          background: rgba(59, 130, 246, 0.08);
          border: 1px solid rgba(59, 130, 246, 0.15);
        `;
      case 'LLM_EXTRACTION_SUCCESS':
        return `
          color: #a855f7;
          background: rgba(168, 85, 247, 0.08);
          border: 1px solid rgba(168, 85, 247, 0.15);
        `;
      case 'ANNOTATION_ACCEPTED':
        return `
          color: #10b981;
          background: rgba(16, 185, 129, 0.08);
          border: 1px solid rgba(16, 185, 129, 0.15);
        `;
      case 'ANNOTATION_REJECTED':
        return `
          color: #ef4444;
          background: rgba(239, 68, 68, 0.08);
          border: 1px solid rgba(239, 68, 68, 0.15);
        `;
      case 'ANNOTATION_CREATED':
        return `
          color: #2563eb;
          background: rgba(37, 99, 235, 0.08);
          border: 1px solid rgba(37, 99, 235, 0.15);
        `;
      case 'ANNOTATION_UPDATED':
      case 'ANNOTATION_CORRECTED':
        return `
          color: #d97706;
          background: rgba(217, 119, 6, 0.08);
          border: 1px solid rgba(217, 119, 6, 0.15);
        `;
      default:
        return `
          color: #6b7280;
          background: rgba(107, 114, 128, 0.08);
          border: 1px solid rgba(107, 114, 128, 0.15);
        `;
    }
  }}
`;

export const EventDesc = styled.p`
  font-size: 11px;
  line-height: 1.4;
  color: ${props => props.theme.colorText};
  margin: 0;
  font-weight: 450;
  word-break: break-word;
`;
