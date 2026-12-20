import { useState, type FormEvent } from 'react';
import { useAuth } from '../context/useAuth';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { toast } from './ui/toast';
import { ShieldCheck, AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';

export function ClinicianLoginDialog() {
  const {
    isAuthModalOpen,
    closeAuthModal,
    login,
    completeNewPassword,
    isLoading,
    authError,
    newPasswordRequired,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMessage = localError || authError;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (newPasswordRequired) {
      if (newPassword.length < 12) {
        setLocalError('Password must be at least 12 characters long.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      try {
        await completeNewPassword(newPassword);
        toast.success('Permanent password set successfully! Signed in.');
      } catch (err: unknown) {
        setLocalError(err instanceof Error ? err.message : 'Failed to set password');
      }
      return;
    }

    if (!email.trim() || !password) {
      setLocalError('Please enter both your email and password.');
      return;
    }

    try {
      await login(email, password);
      toast.success(`Signed in as ${email}`);
    } catch (err: unknown) {
      setLocalError(err instanceof Error ? err.message : 'Invalid credentials');
    }
  };

  return (
    <Dialog open={isAuthModalOpen} onOpenChange={(open) => !open && closeAuthModal()}>
      <DialogContent className="sm:max-w-[400px] gap-0 rounded-2xl border-border/60 p-8 shadow-2xl">
        <DialogHeader className="items-center space-y-3 text-center sm:text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <DialogTitle className="text-xl font-semibold tracking-tight">
              {newPasswordRequired ? 'Set new password' : 'Clinician sign in'}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {newPasswordRequired
                ? 'Choose a permanent password (12+ characters) to continue.'
                : 'Sign in to approve or reject clinical annotations.'}
            </DialogDescription>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {newPasswordRequired ? (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="clinician-new-password"
                  className="text-sm font-medium text-foreground"
                >
                  New password
                </label>
                <div className="relative">
                  <Input
                    id="clinician-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="At least 12 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={isLoading}
                    autoComplete="new-password"
                    autoFocus
                    className="h-10 rounded-lg pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="clinician-confirm-password"
                  className="text-sm font-medium text-foreground"
                >
                  Confirm password
                </label>
                <Input
                  id="clinician-confirm-password"
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                  autoComplete="new-password"
                  className="h-10 rounded-lg"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="clinician-email"
                  className="text-sm font-medium text-foreground"
                >
                  Email
                </label>
                <Input
                  id="clinician-email"
                  type="email"
                  placeholder="doctor@hospital.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  autoComplete="email"
                  autoFocus
                  className="h-10 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="clinician-password"
                  className="text-sm font-medium text-foreground"
                >
                  Password
                </label>
                <div className="relative">
                  <Input
                    id="clinician-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    autoComplete="current-password"
                    className="h-10 rounded-lg pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <Button
            type="submit"
            disabled={isLoading}
            className="mt-2 h-10 w-full rounded-lg font-medium shadow-sm"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {newPasswordRequired ? 'Updating password...' : 'Signing in...'}
              </>
            ) : newPasswordRequired ? (
              'Save password & sign in'
            ) : (
              'Sign in'
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
