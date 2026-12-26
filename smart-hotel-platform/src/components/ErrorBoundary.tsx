import React from "react";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected runtime error",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    if (typeof console !== "undefined") {
      console.error("[ErrorBoundary] Uncaught render error:", error, info);
    }
  }

  private handleReload = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: "" });
    if (typeof window !== "undefined") {
      window.location.href = "/";
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isAr =
      typeof document !== "undefined"
        ? document.documentElement.lang === "ar"
        : true;

    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4">
        <div className="surface-card squircle-lg w-full max-w-md space-y-4 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-red-500/12 text-red-500">
            <AlertTriangle className="h-6 w-6" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[var(--text-primary)]">
              {isAr ? "حدث خطأ غير متوقع" : "Something went wrong"}
            </h1>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {isAr
                ? "نعتذر عن هذا الخلل. يمكنك إعادة تحميل الصفحة أو العودة للصفحة الرئيسية."
                : "Sorry for the interruption. Please reload the page or return home."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-primary inline-flex items-center justify-center gap-1.5 rounded-[14px] py-2.5 text-xs font-bold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isAr ? "إعادة التحميل" : "Reload"}</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="btn-tactile inline-flex items-center justify-center gap-1.5 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <Home className="h-3.5 w-3.5" />
              <span>{isAr ? "الرئيسية" : "Go Home"}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
