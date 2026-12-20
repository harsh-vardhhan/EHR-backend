import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { ChevronDown, Lock, LogOut } from 'lucide-react';

function getDisplayName(email: string): string {
  const local = email.split('@')[0] || email;
  return local.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function ClinicianAuthBadge() {
  const { user, isAuthenticated, openAuthModal, logout } = useAuth();
  const [open, setOpen] = useState(false);

  if (isAuthenticated && user) {
    const initial = (user.email.trim()[0] || 'C').toUpperCase();
    const displayName = getDisplayName(user.email);

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex h-8 items-center gap-2 rounded-full border border-border/70 bg-background pl-1 pr-2.5 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Account menu"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary ring-1 ring-primary/15">
              {initial}
            </span>
            <span className="hidden max-w-[120px] truncate sm:inline">
              {displayName}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          sideOffset={8}
          className="w-60 rounded-xl border-border/70 p-1.5 shadow-lg"
        >
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-medium text-foreground">
              {displayName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          </div>

          <div className="my-1 h-px bg-border/60" />

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              logout();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={openAuthModal}
      className="h-8 gap-1.5 rounded-full border-primary/30 px-3 text-xs font-medium text-primary hover:bg-primary/10"
    >
      <Lock className="h-3.5 w-3.5" />
      <span>Sign in</span>
    </Button>
  );
}
