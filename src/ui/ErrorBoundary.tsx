import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1120] p-6 text-[#f8f3ea]">
          <div className="w-full max-w-md rounded-xl border border-[#f4c97a]/35 bg-[#101a30] p-6">
            <h1 className="font-display text-2xl font-semibold text-[#fff7e8]">
              Connection Interrupted
            </h1>
            <p className="mt-2 text-sm text-[#cbd5e1] leading-relaxed">
              Something went wrong while syncing your Paris session. Your saved progress is safe.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full rounded-lg bg-[#e8b863] hover:bg-[#f2ca7e] py-2.5 text-sm font-semibold text-[#141926] cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
