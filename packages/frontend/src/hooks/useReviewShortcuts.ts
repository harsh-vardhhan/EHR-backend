import { useEffect } from 'react';

interface Options {
  onNext: () => void;
  onPrev: () => void;
  onAccept: () => void;
  onReject: () => void;
  onUndo: () => void;
  onToggleRightDrawer: () => void;
  onToggleLeftSidebar: () => void;
  onEscape: () => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    target.isContentEditable
  );
}

export function useReviewShortcuts(options: Options) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;

      switch (event.key) {
        case 'j':
        case 'ArrowDown':
          event.preventDefault();
          options.onNext();
          break;
        case 'k':
        case 'ArrowUp':
          event.preventDefault();
          options.onPrev();
          break;
        case 'a':
          event.preventDefault();
          options.onAccept();
          break;
        case 'r':
          event.preventDefault();
          options.onReject();
          break;
        case 'u':
          event.preventDefault();
          options.onUndo();
          break;
        case 'm':
          event.preventDefault();
          options.onToggleRightDrawer();
          break;
        case '[':
          event.preventDefault();
          options.onToggleLeftSidebar();
          break;
        case 'Escape':
          options.onEscape();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [options]);
}
