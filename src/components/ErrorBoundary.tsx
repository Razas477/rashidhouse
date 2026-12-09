import { Component, type ErrorInfo, type ReactNode } from 'react';
import type { FirestoreErrorInfo } from '../firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  parsedInfo: FirestoreErrorInfo | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '', parsedInfo: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedInfo: FirestoreErrorInfo | null = null;
    if (error.message && error.message.trim().startsWith('{')) {
      try {
        parsedInfo = JSON.parse(error.message) as FirestoreErrorInfo;
      } catch {
        parsedInfo = null;
      }
    }
    return {
      hasError: true,
      message: error.message || 'An unexpected storefront error occurred.',
      parsedInfo,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const { parsedInfo } = this.state;
      return (
        <div className="min-h-screen bg-[#F7F0E6] text-[#130D0A] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#130D0A]/15 p-8 space-y-5 shadow-lg">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#4A1019]">
                House of Rashid
              </p>
              <h1 className="font-serif text-2xl font-semibold mt-1">
                {parsedInfo ? 'Access or Sync Interrupted' : 'Something Went Wrong'}
              </h1>
            </div>
            <p className="text-sm text-[#130D0A]/75 leading-relaxed">
              {parsedInfo
                ? `Unable to complete ${parsedInfo.operationType} operation${
                    parsedInfo.path ? ` on ${parsedInfo.path}` : ''
                  }. Please ensure you are signed in with the proper account permissions.`
                : this.state.message}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '', parsedInfo: null })}
                className="px-5 py-2.5 bg-[#4A1019] text-[#F7F0E6] text-xs font-semibold uppercase tracking-wider hover:bg-[#350A11]"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 border border-[#130D0A]/25 text-xs font-semibold uppercase tracking-wider hover:bg-[#F7F0E6]"
              >
                Reload Storefront
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
