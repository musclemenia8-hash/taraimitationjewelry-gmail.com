import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Something unexpected occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5E9D9] text-[#3B2923] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#F0E2D1] border border-[#C98791]/45 rounded-2xl p-8 text-center shadow-[0_14px_34px_rgba(73,57,44,0.1)]">
            <h1 className="font-serif text-2xl font-semibold text-[#3B2923] mb-2">
              Tara Imitation Jewelry
            </h1>
            <p className="text-sm text-[#59443D] mb-6 leading-relaxed">
              We encountered a momentary interruption while loading this page. Please reload to continue browsing our collection.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#C98791] text-[#FFF8F0] text-sm font-bold rounded-lg hover:bg-[#AD707B] transition-colors"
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
