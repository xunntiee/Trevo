import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  children: ReactNode;
  fallback?: ReactNode;
};

type State = {
  hasError: boolean;
  error: Error | null;
};

const CHUNK_RELOAD_KEY = "trevo:chunk-reload-attempted";

function isDynamicImportError(error: Error) {
  const message = error.message.toLowerCase();
  return (
    message.includes("failed to fetch dynamically imported module")
    || message.includes("error loading dynamically imported module")
    || message.includes("importing a module script failed")
  );
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("ErrorBoundary caught:", error, info.componentStack);

    if (typeof window === "undefined" || !isDynamicImportError(error)) {
      return;
    }

    try {
      const alreadyRetried = window.sessionStorage.getItem(CHUNK_RELOAD_KEY) === "1";
      if (!alreadyRetried) {
        window.sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
        window.location.reload();
        return;
      }
    } catch {
      // Ignore sessionStorage issues and fall back to the error UI.
    }
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-8 text-center">
          <h2 className="text-2xl font-semibold">Đã xảy ra lỗi</h2>
          <p className="max-w-md text-muted-foreground">
            {this.state.error?.message || "Đã xảy ra lỗi không mong muốn."}
          </p>
          <Button
            variant="outline"
            onClick={() => this.setState({ hasError: false, error: null })}
          >
            Thử lại
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
