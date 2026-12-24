import { Component } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "An unexpected rendering error occurred."
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="abyss-grid-bg flex min-h-screen items-center justify-center p-6">
          <div className="atelier-panel max-w-md rounded-[2px] p-8 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-[2px] bg-vermilion/15 text-vermilion">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="mt-3 font-mono text-[10px] font-semibold tracking-[0.22em] text-vermilion">
              RUNTIME RECOVERY // ERROR BOUNDARY
            </div>
            <h1 className="mt-2 font-serif text-3xl text-ink">Something went adrift</h1>
            <p className="mt-2 text-xs leading-relaxed text-muted">{this.state.message}</p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-[2px] bg-vermilion px-4 py-2 font-mono text-[10px] font-semibold tracking-[0.18em] text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>RELOAD STUDIO</span>
              </button>
              <a
                href="/"
                className="inline-flex items-center rounded-[2px] border border-[var(--border-strong)] px-4 py-2 font-mono text-[10px] font-semibold tracking-[0.18em] text-ink hover:border-sea hover:text-sea"
              >
                HOME
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
