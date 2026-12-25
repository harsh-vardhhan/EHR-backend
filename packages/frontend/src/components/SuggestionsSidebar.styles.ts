import styled from 'styled-components';
import { Tags } from 'lucide-react';

export const SidebarContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid ${props => props.theme.colorBorderSecondary};
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(24, 24, 27, 0.7)' : 'rgba(255, 255, 255, 0.8)'} !important;
  backdrop-filter: blur(16px);
  box-shadow: 0 8px 32px ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(0, 0, 0, 0.4)' : 'rgba(0, 0, 0, 0.04)'};
`;

export const BackButtonWrapper = styled.div`
  padding: 12px 16px;
  border-bottom: 1px solid ${props => props.theme.colorBorderSecondary};
`;

export const TabsHeader = styled.div`
  display: flex;
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)'};
  border-bottom: 1px solid ${props => props.theme.colorBorderSecondary};
  padding: 4px;
  gap: 4px;
`;

export const TabButton = styled.button<{ $active: boolean }>`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  padding: 8px 12px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease-in-out;
  background: ${props => props.$active ? (props.theme.colorBgBase === '#09090b' ? '#312e81' : '#e0e7ff') : 'transparent'};
  color: ${props => props.$active ? (props.theme.colorBgBase === '#09090b' ? '#e0e7ff' : '#4338ca') : props.theme.colorTextSecondary};

  &:hover {
    background: ${props => props.$active ? '' : (props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)')};
  }
`;

export const ContentWrapper = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
`;

export const HeaderSection = styled.div`
  padding: 14px 20px;
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.01)'};
  border-bottom: 1px solid ${props => props.theme.colorBorderSecondary};
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

export const HeaderText = styled.span`
  font-size: 11px;
  color: ${props => props.theme.colorTextSecondary};
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-weight: 600;
`;

export const ChipList = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 16px;
`;

export const RelationshipsScrollContainer = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 16px;
`;

export const StyledTagsIcon = styled(Tags)`
  color: ${props => props.theme.colorPrimary};
  width: 16px;
  height: 16px;
`;

export const CountText = styled.span`
  font-weight: 600;
  color: ${props => props.theme.colorTextBase};
  font-size: 13px;
`;

export const ChipWrapper = styled.div`
  margin-bottom: 12px;
`;

export const ManualLinkerCard = styled.div`
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.02)' : 'rgba(255, 255, 255, 0.5)'};
  border: 1px solid ${props => props.theme.colorBorderSecondary};
  border-left: 3px solid #6366f1;
  border-radius: 12px;
  padding: 14px;
  box-shadow: 0 4px 12px ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.01)'};
  backdrop-filter: blur(8px);
`;

export const StyledSelect = styled.select`
  width: 100%;
  background: ${props => props.theme.colorBgBase === '#09090b' ? '#18181b' : '#ffffff'};
  border: 1px solid ${props => props.theme.colorBorderSecondary};
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 11px;
  color: ${props => props.theme.colorTextBase};
  outline: none;
  cursor: pointer;
  transition: all 0.2s ease;

  &:focus {
    border-color: ${props => props.theme.colorPrimary};
  }
`;

export const RelationCard = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.015)' : 'rgba(255, 255, 255, 0.5)'};
  border: 1px solid ${props => props.theme.colorBorderSecondary};
  border-radius: 12px;
  padding: 14px 10px;
  gap: 8px;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  backdrop-filter: blur(8px);

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(0, 0, 0, 0.3)' : 'rgba(99, 102, 241, 0.06)'};
    border-color: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(99, 102, 241, 0.3)' : 'rgba(99, 102, 241, 0.2)'};
  }
`;

export const RelationInfo = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

export const RelationRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
`;

export const SourceEntityWrapper = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  justify-content: flex-end;
`;

export const TargetEntityWrapper = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  justify-content: flex-start;
`;

export const RelationLinkWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 90px;
  flex-shrink: 0;
  position: relative;
  padding: 0 4px;
`;

export const RelationArrowLine = styled.div`
  width: 100%;
  height: 1px;
  background: linear-gradient(90deg,
    transparent,
    ${props => props.theme.colorTextSecondary}44 20%,
    ${props => props.theme.colorTextSecondary}44 80%,
    transparent
  );
  margin-top: 4px;
  position: relative;

  &::after {
    content: '';
    position: absolute;
    right: 8px;
    top: -2.5px;
    width: 5px;
    height: 5px;
    border-top: 1px solid ${props => props.theme.colorTextSecondary}aa;
    border-right: 1px solid ${props => props.theme.colorTextSecondary}aa;
    transform: rotate(45deg);
  }
`;

export const RelationBadge = styled.span<{ $type: string }>`
  font-size: 8px;
  font-weight: 800;
  text-transform: uppercase;
  padding: 1.5px 5px;
  border-radius: 5px;
  letter-spacing: 0.05em;
  white-space: nowrap;
  border: 1px solid transparent;
  text-align: center;

  ${props => {
    switch (props.$type) {
      case 'treatment_for':
        return 'color: #10b981; background: rgba(16, 185, 129, 0.06); border-color: rgba(16, 185, 129, 0.15);';
      case 'contraindicated_with':
        return 'color: #ef4444; background: rgba(239, 68, 68, 0.06); border-color: rgba(239, 68, 68, 0.15);';
      case 'associated_with':
        return 'color: #6366f1; background: rgba(99, 102, 241, 0.06); border-color: rgba(99, 102, 241, 0.15);';
      default:
        return 'color: #8b5cf6; background: rgba(139, 92, 246, 0.06); border-color: rgba(139, 92, 246, 0.15);';
    }
  }}
`;

export const ConfidenceRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 8.5px;
  color: ${props => props.theme.colorTextSecondary};
  font-weight: 500;
  margin-top: 6px;
  opacity: 0.8;
`;

export const ConfidenceDot = styled.div<{ $value: number }>`
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: ${props => props.$value > 0.8 ? '#10b981' : props.$value > 0.5 ? '#f59e0b' : '#ef4444'};
`;

export const EntitySpan = styled.span<{ $type: string }>`
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 6px;
  width: fit-content;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;

  ${props => {
    switch (props.$type) {
      case 'Clinical Condition':
        return 'background: rgba(19, 194, 194, 0.08); color: #13c2c2; border: 1px solid rgba(19, 194, 194, 0.2);';
      case 'Medication Statement':
        return 'background: rgba(250, 140, 22, 0.08); color: #fa8c16; border: 1px solid rgba(250, 140, 22, 0.2);';
      case 'Clinical Finding':
        return 'background: rgba(82, 196, 26, 0.08); color: #52c41a; border: 1px solid rgba(82, 196, 26, 0.2);';
      case 'Medical Procedure':
        return 'background: rgba(47, 84, 235, 0.08); color: #2f54eb; border: 1px solid rgba(47, 84, 235, 0.2);';
      default:
        return 'background: rgba(156, 163, 175, 0.08); color: #9ca3af; border: 1px solid rgba(156, 163, 175, 0.2);';
    }
  }}
`;

export const DeleteButton = styled.button`
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${props => props.theme.colorTextSecondary};
  transition: all 0.2s ease;

  &:hover {
    background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.1)'};
    color: #ef4444;
  }
`;
