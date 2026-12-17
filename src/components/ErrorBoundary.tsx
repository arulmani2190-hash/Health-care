import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed && parsed.error) {
        readable = `${parsed.error}${parsed.path ? ` (${parsed.operationType} on ${parsed.path})` : ''}`;
      }
    } catch {
      // Plain error string
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
            <div className="flex items-center gap-2.5 text-light-error">
              <span className="material-symbols-outlined text-xl" aria-hidden="true">
                error
              </span>
              <h1 className="font-headline text-lg font-semibold text-light-on-surface">
                Unable to load patient portal
              </h1>
            </div>
            <p className="text-sm text-light-on-surface-variant">{this.state.message}</p>
            <div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-sm font-medium hover:bg-light-primary-container transition-colors"
              >
                Reload portal
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
