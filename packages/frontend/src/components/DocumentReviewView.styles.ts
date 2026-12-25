import styled from 'styled-components';
import { Shield } from 'lucide-react';

export const MainLayout = styled.div`
  height: 100vh;
  overflow: hidden;
  background: ${props => props.theme.colorBgLayout};
  display: flex;
  width: 100%;
`;

export const LoadingContainer = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  height: 100vh;
  background: ${props => props.theme.colorBgLayout};
  width: 100%;
`;

export const SidebarContainer = styled.div<{ $collapsed: boolean }>`
  width: ${props => props.$collapsed ? '0px' : '300px'};
  transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: ${props => props.$collapsed ? '0' : '12px 6px 12px 12px'};
  flex-shrink: 0;

  @media (max-width: 991px) {
    display: none;
  }
`;

export const RightSidebarContainer = styled.div<{ $collapsed: boolean }>`
  width: ${props => props.$collapsed ? '0px' : '280px'};
  transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: ${props => props.$collapsed ? '0' : '12px 12px 12px 6px'};
  flex-shrink: 0;

  @media (max-width: 991px) {
    display: none;
  }
`;

export const MiddleContainer = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  height: 100%;
`;

export const MobileHeader = styled.div`
  background: ${props => props.theme.colorBgContainer};
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid ${props => props.theme.colorBgBase === '#09090b' ? '#303030' : '#f0f0f0'};
  height: 64px;
  line-height: 64px;
  flex-shrink: 0;

  @media (min-width: 992px) {
    display: none !important;
  }
`;

export const MainContent = styled.div`
  position: relative;
  background: transparent;
  overflow: hidden;
  padding: 0;
  display: flex;
  flex-direction: column;
  flex: 1;
  height: 100%;

  @media (min-width: 992px) {
    padding: 12px;
  }
`;

export const TabContentWrapper = styled.div`
  height: 100%;
  overflow-y: auto;
`;

export const LoadingTitle = styled.h5`
  margin-top: 16px;
  font-weight: 600;
  color: ${props => props.theme.colorTextBase};
`;

export const ControlBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 18px;
  margin-bottom: 12px;
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(24, 24, 27, 0.4)' : 'rgba(255, 255, 255, 0.5)'};
  border: 1px solid ${props => props.theme.colorBorderSecondary};
  border-radius: 12px;
  backdrop-filter: blur(12px);
`;

export const ControlLeftGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

export const ShieldIconActive = styled(Shield)`
  color: #10b981;
  width: 16px;
  height: 16px;
  fill: rgba(16, 185, 129, 0.1);
`;

export const ControlText = styled.span`
  font-size: 13px;
  font-weight: 600;
  color: ${props => props.theme.colorText};
`;

export const SidebarTabsContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
`;

export const TabHeader = styled.div`
  display: flex;
  background: ${props => props.theme.colorBgBase === '#09090b' ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)'};
  border: 1px solid ${props => props.theme.colorBorderSecondary};
  border-radius: 12px;
  padding: 4px;
  margin-bottom: 12px;
  width: 100%;
`;

export const TabButton = styled.button<{ $active: boolean }>`
  flex: 1;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  background: ${props => props.$active ? (props.theme.colorBgBase === '#09090b' ? '#27272a' : '#ffffff') : 'transparent'};
  color: ${props => props.$active ? props.theme.colorText : props.theme.colorTextSecondary};
  box-shadow: ${props => props.$active ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'};
  transition: all 0.2s ease;

  &:hover {
    color: ${props => props.theme.colorText};
  }
`;

export const TabContent = styled.div`
  flex: 1;
  overflow: hidden;
`;
