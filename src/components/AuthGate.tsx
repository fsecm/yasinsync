import React, {useState} from 'react';
import {LogIn, LogOut, ShieldAlert} from 'lucide-react';
import type {User} from 'firebase/auth';
import {firebaseDataLayer} from '../services/firebaseDataLayer';

interface AuthGateProps {
  loading: boolean;
  user: User | null;
  unauthorized: boolean;
  deniedEmail?: string | null;
  onClearDenied?: () => void;
}

/**
 * Calm, single-user Google Sign-In gate.
 * Shown only when Firebase mode is enabled via env variables.
 * Never exposes public sign-up, email/password, or anonymous auth.
 */
export const AuthGate: React.FC<AuthGateProps> = ({
  loading,
  user,
  unauthorized,
  deniedEmail,
  onClearDenied,
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setBusy(true);
    setError(null);
    onClearDenied?.();
    try {
      await firebaseDataLayer.signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setError(null);
    try {
      await firebaseDataLayer.signOutUser();
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{backgroundColor: 'var(--bg)'}}
      >
        <div className="ys-card p-6 w-full max-w-sm text-center space-y-2">
          <div className="text-base font-semibold" style={{color: 'var(--text)'}}>
            YasinSync
          </div>
          <p className="text-sm" style={{color: 'var(--text-muted)'}}>
            Checking your account...
          </p>
        </div>
      </div>
    );
  }

  if (unauthorized) {
    const label = deniedEmail ?? user?.email ?? user?.uid;
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{backgroundColor: 'var(--bg)'}}
      >
        <div className="ys-card p-6 w-full max-w-sm space-y-4">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto"
            style={{backgroundColor: 'var(--surface-subtle)', color: 'var(--danger)'}}
          >
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="text-center space-y-1">
            <h1 className="text-lg font-semibold" style={{color: 'var(--text)'}}>
              Access denied
            </h1>
            <p className="text-sm leading-relaxed" style={{color: 'var(--text-muted)'}}>
              {label ? (
                <>
                  The account{' '}
                  <span className="font-medium" style={{color: 'var(--text)'}}>
                    {label}
                  </span>{' '}
                  has been signed out. Only the owner account can open YasinSync.
                </>
              ) : (
                'This account has been signed out. Only the owner account can open YasinSync.'
              )}
            </p>
          </div>
          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={busy}
              className="ys-btn-primary w-full min-h-[48px] text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>{busy ? 'Signing out...' : 'Sign out'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={busy}
              className="ys-btn-primary w-full min-h-[48px] text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              <span>{busy ? 'Signing in...' : 'Sign in with another account'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6"
      style={{backgroundColor: 'var(--bg)'}}
    >
      <div className="ys-card p-6 w-full max-w-sm space-y-5">
        <div className="text-center space-y-2">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto font-semibold text-base"
            style={{backgroundColor: 'var(--primary)', color: '#FFFFFF'}}
          >
            YS
          </div>
          <h1 className="text-xl font-semibold tracking-tight" style={{color: 'var(--text)'}}>
            YasinSync
          </h1>
          <p className="text-sm leading-relaxed" style={{color: 'var(--text-muted)'}}>
            Private daily workspace synced offline-first to your Firebase account.
          </p>
        </div>

        {error && (
          <div
            className="p-3 rounded-xl border text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              borderColor: 'var(--danger)',
              color: 'var(--danger)',
            }}
          >
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleSignIn}
          disabled={busy}
          className="ys-btn-primary w-full min-h-[48px] text-sm font-medium inline-flex items-center justify-center gap-2"
        >
          <LogIn className="w-4 h-4" />
          <span>{busy ? 'Signing in...' : 'Sign in with Google'}</span>
        </button>

        <p className="text-[11px] text-center" style={{color: 'var(--text-muted)'}}>
          Google sign-in only · Single owner account
        </p>
      </div>
    </div>
  );
};
