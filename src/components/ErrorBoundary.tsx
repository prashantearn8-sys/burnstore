import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Something went wrong.';
    try {
      const parsed = JSON.parse(readable) as { error?: string };
      if (parsed?.error) readable = parsed.error;
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Burnstore ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f7f6f2] text-[#0b0b0c] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#d4d1c9] bg-white p-8 space-y-4">
            <h1 className="font-display text-3xl uppercase">Something hit a snag</h1>
            <p className="text-sm text-[#585855] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white px-6 py-3 text-sm tracking-wider transition-colors cursor-pointer"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
