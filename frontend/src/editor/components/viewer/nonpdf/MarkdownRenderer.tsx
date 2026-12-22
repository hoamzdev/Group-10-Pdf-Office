import React, {
  Component,
  Suspense,
  lazy,
  useState,
  type ComponentType,
} from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@editor/ui/Button";

type MarkdownRendererImplComponent = ComponentType<{ content: string }>;

let loadedMarkdownRendererImpl: MarkdownRendererImplComponent | undefined;

const loadMarkdownRendererImpl = () =>
  import("@editor/components/viewer/nonpdf/MarkdownRendererImpl").then(
    (module) => {
      loadedMarkdownRendererImpl = module.default;
      return module;
    },
  );

export function preloadMarkdownRenderer(): void {
  if (loadedMarkdownRendererImpl) return;
  loadMarkdownRendererImpl().catch(() => undefined);
}

function rawMarkdown(content: string): React.ReactNode {
  return <div style={{ whiteSpace: "pre-wrap" }}>{content}</div>;
}

class MarkdownBoundary extends Component<
  { children: React.ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function MarkdownBlock({ content }: { content: string }) {
  const { t } = useTranslation();

  const [MarkdownRendererImpl, setMarkdownRendererImpl] =
    useState<MarkdownRendererImplComponent>(
      () => loadedMarkdownRendererImpl ?? lazy(loadMarkdownRendererImpl),
    );
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div style={{ whiteSpace: "pre-wrap" }}>
        {content}
        <div style={{ marginTop: "var(--mantine-spacing-sm)" }}>
          <Button
            variant="secondary"
            onClick={() => {
              setMarkdownRendererImpl(lazy(loadMarkdownRendererImpl));
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            {t("errorBoundary.tryAgain", "Try Again")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <MarkdownBoundary key={attempt} onError={() => setFailed(true)}>
      <Suspense fallback={rawMarkdown(content)}>
        <MarkdownRendererImpl content={content} />
      </Suspense>
    </MarkdownBoundary>
  );
}

export function renderMarkdown(content: string): React.ReactNode[] {
  return [<MarkdownBlock key="md" content={content} />];
}
