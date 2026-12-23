import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './ui/button';

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** Keeps a render or lazy-chunk failure from blanking the whole dashboard. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Stay dashboard render error', error, info.componentStack);
  }

  componentDidUpdate(previousProps: ErrorBoundaryProps) {
    if (this.state.hasError && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex min-h-40 flex-col items-center justify-center gap-3 border border-border bg-card px-4 py-8 text-center">
        <p className="text-sm font-semibold">حدث خطأ في عرض هذه الصفحة.</p>
        <p className="text-xs text-muted-foreground">حدّث الصفحة للمتابعة. بياناتك لم تتغير.</p>
        <Button type="button" onClick={() => window.location.reload()}>
          تحديث الصفحة
        </Button>
      </div>
    );
  }
}
