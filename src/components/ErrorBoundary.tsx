import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center p-6 bg-[var(--bg)] text-[var(--text)]">
          <div className="glass-strong rounded-3xl p-8 max-w-md w-full text-center space-y-4">
            <h1 className="font-serif-display text-2xl font-semibold">Something went gently sideways</h1>
            <p className="text-sm text-[var(--text-muted)]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-2xl bg-[var(--accent)] text-white text-sm font-semibold min-h-[44px]"
            >
              Reload Bigil
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
