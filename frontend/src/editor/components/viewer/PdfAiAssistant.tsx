import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { Alert, Drawer, Loader, Textarea } from "@mantine/core";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Icon } from "@editor/ui/Icon";
import { Button } from "@editor/ui/Button";
import { useViewer } from "@editor/contexts/ViewerContext";
import {
  aiError,
  aiService,
  type AiArtifact,
  type AiSettings,
  type AiTurn,
} from "@editor/services/aiService";
import { useNavigate } from "react-router-dom";
import { privateContentClassName } from "@editor/components/shared/privateContentClassName";
import "./PdfAiAssistant.css";

const PdfAiResultPreview = lazy(() => import("./PdfAiResultPreview"));

interface Message extends AiTurn {
  pages?: number[];
  artifact?: AiArtifact | null;
  appliedEditId?: string;
  reverted?: boolean;
}
interface ChatSessionState {
  messages: Message[];
  draft: string;
  selectedSnippet: string;
}

export interface AiAppliedEditHandle {
  newVersion: string;
  undo: () => Promise<void>;
}

export type ApplyPdfEditFn = (
  blob: Blob,
  onBeforeSwitch?: (handle: AiAppliedEditHandle) => void,
) => Promise<AiAppliedEditHandle | null>;

const MAX_CHAT_SESSIONS = 50;
const chatSessions = new Map<string, ChatSessionState>();
const reopenSessionKeys = new Set<string>();
const appliedEditUndos = new Map<
  string,
  { prevVersion: string; undo: () => Promise<void> }
>();
let nextAppliedEditSeq = 1;

function base64ToPdfBlob(base64: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: "application/pdf" });
}

function readChatSession(key: string): ChatSessionState | undefined {
  return chatSessions.get(key);
}

function writeChatSession(key: string, state: ChatSessionState): void {
  if (!state.messages.length && !state.draft && !state.selectedSnippet) {
    chatSessions.delete(key);
    return;
  }
  chatSessions.delete(key);
  chatSessions.set(key, state);
  while (chatSessions.size > MAX_CHAT_SESSIONS) {
    const oldest = chatSessions.keys().next().value;
    if (oldest === undefined) break;
    chatSessions.delete(oldest);
  }
}

/** Clears cached AI chat sessions (used by tests to isolate runs). */
export function resetPdfAiChatSessions(): void {
  chatSessions.clear();
  reopenSessionKeys.clear();
  appliedEditUndos.clear();
}

export interface PdfAiAssistantProps {
  file: File;
  version: string;
  revision: number;
  rightOffset?: number;
  isLocked?: boolean;
  onOpenChange?: (opened: boolean) => void;
  onApplyPdfEdit?: ApplyPdfEditFn;
}

export function PdfAiAssistant(props: PdfAiAssistantProps) {
  return <DocumentChat key={`${props.version}:${props.revision}`} {...props} />;
}

function DocumentChat({
  file,
  version,
  revision,
  rightOffset = 0,
  isLocked = false,
  onOpenChange,
  onApplyPdfEdit,
}: PdfAiAssistantProps) {
  const sessionKey = `${version}:${revision}`;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { exportActions, scrollActions, getDocumentPermissions } = useViewer();
  const [opened, setOpened] = useState(() => {
    if (reopenSessionKeys.has(sessionKey)) {
      reopenSessionKeys.delete(sessionKey);
      return true;
    }
    return false;
  });

  useEffect(() => {
    onOpenChange?.(opened);
  }, [opened, onOpenChange]);

  useEffect(() => () => onOpenChange?.(false), [onOpenChange]);
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>(
    () => readChatSession(sessionKey)?.messages ?? [],
  );
  const [draft, setDraft] = useState(
    () => readChatSession(sessionKey)?.draft ?? "",
  );
  const [selectedSnippet, setSelectedSnippet] = useState(
    () => readChatSession(sessionKey)?.selectedSnippet ?? "",
  );
  const [pending, setPending] = useState(false);
  const [revertingEditId, setRevertingEditId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [previewArtifact, setPreviewArtifact] = useState<AiArtifact | null>(
    null,
  );
  const controller = useRef<AbortController | null>(null);
  const settingsController = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const pendingRevertRef = useRef<{
    messages: Message[];
    draft: string;
    snippet: string;
  } | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    writeChatSession(sessionKey, { messages, draft, selectedSnippet });
  }, [sessionKey, messages, draft, selectedSnippet]);

  useEffect(
    () => () => {
      generation.current++;
      controller.current?.abort();
      settingsController.current?.abort();
      if (pendingRevertRef.current) {
        writeChatSession(sessionKey, {
          messages: pendingRevertRef.current.messages,
          draft: pendingRevertRef.current.draft,
          selectedSnippet: pendingRevertRef.current.snippet,
        });
        pendingRevertRef.current = null;
      }
    },
    [sessionKey],
  );

  useEffect(() => {
    if (!opened) return;
    function load() {
      settingsController.current?.abort();
      const abort = new AbortController();
      settingsController.current = abort;
      setSettingsLoading(true);
      setError("");
      void aiService
        .settings(abort.signal)
        .then((value) => {
          if (!abort.signal.aborted) setSettings(value);
        })
        .catch((err: unknown) => {
          if (!abort.signal.aborted) setError(aiError(err));
        })
        .finally(() => {
          if (!abort.signal.aborted) setSettingsLoading(false);
        });
    }
    load();
    window.addEventListener("pdf-ai-settings-changed", load);
    return () => {
      settingsController.current?.abort();
      window.removeEventListener("pdf-ai-settings-changed", load);
    };
  }, [opened]);

  useEffect(() => {
    const onAskSelection = (event: Event) => {
      const detail = (event as CustomEvent<{ text?: string }>).detail;
      const snippet = detail?.text?.trim();
      if (!snippet) return;
      setSelectedSnippet(snippet);
      setOpened(true);
      requestAnimationFrame(() => composer.current?.focus());
    };
    window.addEventListener("pdf-ai-ask-selection", onAskSelection);
    return () => {
      window.removeEventListener("pdf-ai-ask-selection", onAskSelection);
    };
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, pending, error]);

  async function send(text = draft) {
    const question = text.trim();
    if (!question || pending || !settings?.configured || !settings.available)
      return;
    if (!getDocumentPermissions().canCopyContents) {
      setError(
        t(
          "ai.chat.copyRestricted",
          "This PDF does not allow copying text for AI.",
        ),
      );
      return;
    }
    const snippet = selectedSnippet.trim();
    if (!snippet && file.size > 100 * 1024 * 1024) {
      setError(t("ai.chat.fileLimit", "AI supports PDFs up to 100 MB."));
      return;
    }
    const token = ++generation.current;
    const abort = new AbortController();
    controller.current = abort;
    const previous = messages;
    const displayContent = snippet
      ? `> ${snippet.replace(/\n/g, "\n> ")}\n\n${question}`
      : question;
    pendingRevertRef.current = { messages: previous, draft: question, snippet };
    setDraft("");
    setSelectedSnippet("");
    setError("");
    setPending(true);
    setMessages([...previous, { role: "user", content: displayContent }]);
    try {
      const historyPayload = previous.map(({ role, content }) => ({
        role,
        content: content.slice(0, 12000),
      }));
      let reply;
      if (snippet) {
        reply = await aiService.chatSelection(
          snippet,
          question,
          historyPayload,
          abort.signal,
        );
      } else {
        
        const bytes = await exportActions.saveAsCopy();
        if (abort.signal.aborted || token !== generation.current) return;
        if (!bytes)
          throw new Error(
            t(
              "ai.chat.exportFailed",
              "The PDF is not ready. Wait for it to load and try again.",
            ),
          );
        const snapshot = new File([bytes], file.name, {
          type: "application/pdf",
        });
        reply = await aiService.chat(
          snapshot,
          question,
          historyPayload,
          abort.signal,
        );
      }
      if (abort.signal.aborted || token !== generation.current) return;
      const shouldApplyInPlace =
        reply.artifact?.mode === "in-place" && Boolean(onApplyPdfEdit);
      if (shouldApplyInPlace && reply.artifact && onApplyPdfEdit) {
        let transferred = false;
        const transferToNewVersion = (applied: AiAppliedEditHandle) => {
          if (transferred) return;
          transferred = true;
          const editId = `ai-edit-${nextAppliedEditSeq++}`;
          appliedEditUndos.set(editId, {
            prevVersion: version,
            undo: applied.undo,
          });
          const nextMessages: Message[] = [
            ...previous,
            { role: "user", content: displayContent },
            {
              role: "assistant",
              content: reply.answer,
              pages: reply.pages,
              appliedEditId: editId,
            },
          ];
          const nextSessionKey = `${applied.newVersion}:${revision}`;
          pendingRevertRef.current = null;
          writeChatSession(nextSessionKey, {
            messages: nextMessages,
            draft: "",
            selectedSnippet: "",
          });
          reopenSessionKeys.add(nextSessionKey);
          setMessages(nextMessages);
        };
        const applied = await onApplyPdfEdit(
          base64ToPdfBlob(reply.artifact.base64),
          transferToNewVersion,
        );
        if (applied) {
          transferToNewVersion(applied);
          return;
        }
      }
      setMessages((value) => [
        ...value,
        {
          role: "assistant",
          content: reply.answer,
          pages: reply.pages,
          artifact: reply.artifact,
        },
      ]);
      if (reply.artifact) setPreviewArtifact(reply.artifact);
    } catch (err) {
      if (abort.signal.aborted || token !== generation.current) return;
      setMessages(previous);
      setDraft(question);
      if (snippet) setSelectedSnippet(snippet);
      setError(aiError(err));
    } finally {
      if (token === generation.current) {
        pendingRevertRef.current = null;
        setPending(false);
        controller.current = null;
        composer.current?.focus();
      }
    }
  }

  async function undoAppliedEdit(editId: string) {
    const entry = appliedEditUndos.get(editId);
    if (!entry || revertingEditId) return;
    setRevertingEditId(editId);
    setError("");
    try {
      const updatedMessages = messages.map((msg) =>
        msg.appliedEditId === editId ? { ...msg, reverted: true } : msg,
      );
      const prevSessionKey = `${entry.prevVersion}:${revision}`;
      writeChatSession(prevSessionKey, {
        messages: updatedMessages,
        draft,
        selectedSnippet,
      });
      reopenSessionKeys.add(prevSessionKey);
      appliedEditUndos.delete(editId);
      setMessages(updatedMessages);
      await entry.undo();
    } catch (err) {
      setError(aiError(err));
    } finally {
      setRevertingEditId(null);
    }
  }

  function cancel() {
    generation.current++;
    controller.current?.abort();
    controller.current = null;
    const revert = pendingRevertRef.current;
    pendingRevertRef.current = null;
    setPending(false);
    if (revert) {
      setMessages(revert.messages);
      setDraft(revert.draft);
      if (revert.snippet) setSelectedSnippet(revert.snippet);
      return;
    }
    const last = messages.at(-1);
    if (last?.role === "user") {
      setDraft(last.content);
      setMessages(messages.slice(0, -1));
    }
  }

  const ready = settings?.available && settings.configured;
  const suggestions = [
    t("ai.chat.suggestSummary", "Tóm tắt nội dung file này"),
    t("ai.chat.suggestKeyPoints", "Các ý chính trong tài liệu là gì?"),
  ];

  return (
    <>
      {!opened && !isLocked && (
        <button
          type="button"
          className="pdf-ai-fab"
          style={{ right: `calc(${rightOffset}rem + 1rem)` }}
          aria-label={t("ai.chat.open", "Ask AI about this PDF")}
          title={t("ai.chat.open", "Ask AI about this PDF")}
          onClick={() => setOpened(true)}
        >
          <Icon name="sparkles" size={22} />
        </button>
      )}
      <Drawer
        opened={opened}
        onClose={() => setOpened(false)}
        withinPortal={false}
        position="right"
        size="28rem"
        padding={0}
        withOverlay={false}
        trapFocus={false}
        lockScroll={false}
        closeOnClickOutside={false}
        title={
          <div className="pdf-ai-heading">
            <span className="pdf-ai-heading__icon">
              <Icon name="sparkles" size={21} />
            </span>
            <div>
              <strong>{t("ai.chat.title", "PDF assistant")}</strong>
              <small>{t("ai.chat.scope", "Only this document")}</small>
            </div>
          </div>
        }
        classNames={{
          inner: isTauri() ? "pdf-ai-drawer-inner--desktop" : undefined,
          content: isTauri() ? "pdf-ai-drawer pdf-ai-drawer--desktop" : "pdf-ai-drawer",
          body: isTauri() ? "pdf-ai-body pdf-ai-body--desktop" : "pdf-ai-body",
          header: "pdf-ai-header",
        }}
      >
        <div className="pdf-ai-file">
          <Icon name="file-text" size={18} />
          <span className={privateContentClassName} title={file.name}>
            {file.name}
          </span>
          <button
            type="button"
            className="pdf-ai-icon-button"
            disabled={pending || messages.length === 0}
            aria-label={t("ai.chat.clear", "Clear this conversation")}
            title={t("ai.chat.clear", "Clear this conversation")}
            onClick={() => {
              setMessages([]);
              setError("");
            }}
          >
            <Icon name="trash" size={16} />
          </button>
        </div>
        <div
          className="pdf-ai-messages"
          role="log"
          aria-label={t("ai.chat.messages", "Conversation")}
          aria-live="polite"
          aria-busy={pending}
        >
          {messages.length === 0 && (
            <div className="pdf-ai-welcome">
              <div className="pdf-ai-welcome__mark">
                <Icon name="message-circle" size={31} />
              </div>
              <h2>{t("ai.chat.welcome", "Hi, let's explore this PDF.")}</h2>
              <p>
                {t(
                  "ai.chat.welcomeDescription",
                  "Ask a question, find an important detail or split your document with a message.",
                )}
              </p>
              <div className="pdf-ai-suggestions">
                {suggestions.map((text) => (
                  <button
                    type="button"
                    key={text}
                    disabled={!ready || isLocked || settingsLoading || pending}
                    onClick={() => void send(text)}
                  >
                    <span>{text}</span>
                    <Icon name="arrow-right" size={17} />
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((message, index) => (
            <article
              key={index}
              className={`pdf-ai-message pdf-ai-message--${message.role} ${privateContentClassName}`}
            >
              <div className="pdf-ai-message__label">
                {message.role === "user"
                  ? t("ai.chat.you", "You")
                  : t("ai.chat.title", "PDF assistant")}
              </div>
              <div className="pdf-ai-markdown">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: ({ href, children }) => {
                      const match = /^#page-(\d+)$/.exec(href ?? "");
                      const page = match ? Number(match[1]) : null;
                      return page && message.pages?.includes(page) ? (
                        <button
                          type="button"
                          className="pdf-ai-citation"
                          onClick={() => scrollActions.scrollToPage(page)}
                        >
                          {children}
                        </button>
                      ) : (
                        <span>{children}</span>
                      );
                    },
                    
                    img: ({ alt }) => <span>{alt}</span>,
                  }}
                >
                  {message.content}
                </ReactMarkdown>
              </div>
              {Boolean(message.pages?.length) && (
                <div className="pdf-ai-sources">
                  {t("ai.chat.readPages", "Pages read:")}{" "}
                  {message.pages?.map((page) => (
                    <button
                      type="button"
                      key={page}
                      onClick={() => scrollActions.scrollToPage(page)}
                    >
                      {page}
                    </button>
                  ))}
                </div>
              )}
              {message.artifact && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftSection={<Icon name="eye" size={16} />}
                  onClick={() => setPreviewArtifact(message.artifact!)}
                >
                  {t("ai.preview.open", "Preview results")}
                </Button>
              )}
              {message.appliedEditId && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={
                    message.reverted ||
                    !appliedEditUndos.has(message.appliedEditId) ||
                    revertingEditId !== null
                  }
                  leftSection={<Icon name="undo-2" size={16} />}
                  onClick={() => void undoAppliedEdit(message.appliedEditId!)}
                >
                  {message.reverted
                    ? t("ai.edit.reverted", "Đã hoàn tác")
                    : revertingEditId === message.appliedEditId
                      ? t("ai.edit.reverting", "Đang hoàn tác…")
                      : t("ai.edit.undo", "Hoàn tác")}
                </Button>
              )}
            </article>
          ))}
          {pending && (
            <div className="pdf-ai-thinking">
              <Loader size={15} />
              <span>{t("ai.chat.thinking", "Reading your PDF…")}</span>
            </div>
          )}
          <div ref={bottom} />
        </div>
        <div className="pdf-ai-composer">
          {error && (
            <Alert color="red" role="alert" mb="sm">
              {error}
            </Alert>
          )}
          {isLocked && (
            <Alert color="yellow" mb="sm">
              {t(
                "ai.chat.lockedNotice",
                "Tài liệu đang được bảo vệ bằng mật khẩu. Mở khóa để tiếp tục chat, hoặc bấm Hoàn tác để quay lại bản trước.",
              )}
            </Alert>
          )}
          {settingsLoading ? (
            <div className="pdf-ai-thinking">
              <Loader size={15} />
              {t("ai.chat.connecting", "Checking AI settings…")}
            </div>
          ) : (
            !ready && (
              <div className="pdf-ai-setup">
                <Icon name="key" size={19} />
                <div>
                  <strong>{t("ai.chat.setupTitle", "Connect your AI")}</strong>
                  <p>
                    {t(
                      "ai.chat.setupDescription",
                      "Connect your Google account, or add an API key in Settings to start chatting.",
                    )}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setOpened(false);
                      void navigate("/settings/general#ai-settings");
                    }}
                  >
                    {t("ai.chat.settings", "Open AI settings")}
                  </Button>
                </div>
              </div>
            )
          )}
          {selectedSnippet && (
            <div className="pdf-ai-selection-chip">
              <div className="pdf-ai-selection-chip__text" title={selectedSnippet}>
                <span className="pdf-ai-selection-chip__label">
                  {t("ai.chat.selectedSnippet", "Đang hỏi đoạn đã bôi đen")}
                </span>
                <p>{selectedSnippet}</p>
              </div>
              <button
                type="button"
                className="pdf-ai-icon-button"
                aria-label={t("ai.chat.removeSnippet", "Bỏ trích đoạn")}
                onClick={() => setSelectedSnippet("")}
              >
                <Icon name="x" size={14} />
              </button>
            </div>
          )}
          <div className="pdf-ai-input-wrap">
            <Textarea
              ref={composer}
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
              autosize
              minRows={2}
              maxRows={5}
              maxLength={4000}
              disabled={!ready || isLocked || settingsLoading || pending}
              aria-label={t("ai.chat.placeholder", "Ask about this PDF…")}
              placeholder={t("ai.chat.placeholder", "Ask about this PDF…")}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  void send();
                }
              }}
            />
            <button
              type="button"
              className="pdf-ai-send"
              disabled={
                !pending &&
                (!ready || isLocked || !draft.trim() || settingsLoading)
              }
              aria-label={
                pending
                  ? t("ai.chat.stop", "Stop")
                  : t("ai.chat.send", "Send message")
              }
              onClick={() => {
                if (pending) cancel();
                else void send();
              }}
            >
              <Icon name={pending ? "square" : "arrow-up"} size={18} />
            </button>
          </div>
          <p className="pdf-ai-disclaimer">
            {t(
              "ai.chat.privacy",
              "Requested pages are sent to your AI provider. Check important answers against the source.",
            )}
          </p>
        </div>
      </Drawer>
      {previewArtifact && (
        <Suspense fallback={null}>
          <PdfAiResultPreview
            artifact={previewArtifact}
            onClose={() => setPreviewArtifact(null)}
          />
        </Suspense>
      )}
    </>
  );
}
