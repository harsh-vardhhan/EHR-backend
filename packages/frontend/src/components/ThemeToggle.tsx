import { Moon, Sun } from 'lucide-react';
import { Button } from './ui/button';
import { useAppTheme } from '../context/useAppTheme';

export function ThemeToggle() {
  const { isDarkMode, toggleTheme } = useAppTheme();

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      className="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground"
      title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}
