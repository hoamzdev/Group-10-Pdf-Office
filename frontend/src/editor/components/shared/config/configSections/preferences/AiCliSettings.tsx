import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Group, PasswordInput, ScrollArea, Select, Stack, Text } from "@mantine/core";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { Button } from "@editor/ui/Button";
import { aiCliService, type CliLoginStatus, type CliModelOption, type CliProvider } from "@editor/services/aiCliService";
import { aiError, aiService, type AiSettings } from "@editor/services/aiService";
import { privateContentClassName } from "@editor/components/shared/privateContentClassName";

const defaultModelOption: CliModelOption = { id: "default", name: "Mặc định của CLI" };
const EFFORT_OPTIONS = [
  { value: "default", label: "Mặc định của model" },
  { value: "low", label: "Low (Nhanh)" },
  { value: "medium", label: "Medium (Cân bằng)" },
  { value: "high", label: "High (Sâu)" },
  { value: "xhigh", label: "Extra High (Rất sâu)" },
];

export function AiCliSettings({ provider, settings, onSaved }: {
  provider: CliProvider; settings: AiSettings | null; onSaved: (value: AiSettings) => void;
}) {
  const [login, setLogin] = useState(false);
  const [status, setStatus] = useState<CliLoginStatus | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [account, setAccount] = useState<string | null>(null);
  const [models, setModels] = useState<CliModelOption[]>([defaultModelOption]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const openedUrl = useRef("");
  const savedCallback = useRef(onSaved);
  savedCallback.current = onSaved;
  const configured = Boolean(settings?.configured && settings.provider === provider);
  const selectedModel = configured && settings?.model ? settings.model : "default";
  const selectedEffort = configured && settings?.effort ? settings.effort : "default";

  useEffect(() => {
    if (!login) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const value = await aiCliService.status();
        if (disposed) return;
        setStatus(value);
        if (!value.active) {
          if (value.success) {
            const saved = await aiService.save({ provider, model: "default", apiKey: "" });
            if (disposed) return;
            savedCallback.current(saved);
            setNotice("Đã kết nối. Bạn có thể mở PDF và hỏi AI ngay.");
            setStatus(null);
          } else setError("Đăng nhập chưa hoàn tất. Bấm Kết nối để thử lại.");
          setLogin(false);
        } else {
          if (value.authUrl && openedUrl.current !== value.authUrl) {
            openedUrl.current = value.authUrl;
            try { await invoke("ai_cli_open_login"); }
            catch { if (!disposed) setError("Chưa mở được trình duyệt. Bấm Mở trang đăng nhập bên dưới."); }
          }
          if (!disposed) timer = setTimeout(poll, 1200);
        }
      } catch (err) {
        if (!disposed) { setError(aiError(err)); setLogin(false); }
      }
    }
    void poll();
    return () => { disposed = true; clearTimeout(timer); };
  }, [login, provider]);

  const loadAccountAndModels = useCallback(async () => {
    if (!isTauri() || !configured) return;
    setModelsLoading(true);
    try {
      const [checkResult, modelList] = await Promise.allSettled([
        aiCliService.check(provider),
        aiCliService.models(provider),
      ]);
      if (checkResult.status === "fulfilled") {
        setAccount(checkResult.value.account ?? (checkResult.value.detail || null));
      }
      if (modelList.status === "fulfilled" && modelList.value.length > 0) {
        setModels(modelList.value);
      }
    } finally {
      setModelsLoading(false);
    }
  }, [configured, provider]);

  useEffect(() => {
    setAccount(null);
    setModels([defaultModelOption]);
    if (configured) void loadAccountAndModels();
  }, [configured, loadAccountAndModels]);

  useEffect(() => () => { void aiCliService.cancelLogin().catch(() => {}); }, []);

  async function selectModel(nextModel: string, nextEffort = selectedEffort) {
    setBusy("model"); setError(""); setNotice("");
    try {
      const saved = await aiService.save({ provider, model: nextModel, apiKey: "", effort: nextEffort });
      savedCallback.current(saved);
      setNotice(`Đã lưu cấu hình: ${nextModel === "default" ? "Mặc định của CLI" : nextModel}${nextEffort !== "default" ? ` · ${nextEffort}` : ""}`);
    } catch (err) {
      setError(aiError(err));
    } finally {
      setBusy("");
    }
  }

  async function run(action: "login" | "input" | "cancel" | "test" | "remove") {
    setBusy(action); setError(""); setNotice("");
    try {
      if (action === "login") {
        openedUrl.current = "";
        setStatus(null); setCode("");
        await aiCliService.login(provider); setLogin(true);
      } else if (action === "input") {
        await aiCliService.input(code); setCode(""); setNotice("Đã gửi mã. Đang hoàn tất kết nối…");
      } else if (action === "cancel") {
        await aiCliService.cancelLogin(); setLogin(false); setStatus(null); setCode("");
      } else if (action === "test") {
        await aiCliService.test(provider, selectedModel, selectedEffort); setNotice("Kết nối hoạt động. AI đã sẵn sàng.");
      } else {
        await aiService.remove(); onSaved({ configured: false, available: true, provider, model: "" });
        setAccount(null); setModels([defaultModelOption]);
        setStatus(null); setNotice("Đã ngắt kết nối AI trong ứng dụng.");
      }
    } catch (err) { setError(aiError(err)); }
    finally { setBusy(""); }
  }

  if (!isTauri()) return <Alert color="yellow">Đăng nhập tài khoản AI có trong ứng dụng desktop. Hãy mở bản cài trên máy.</Alert>;
  return <Stack gap="md">
    <Text size="sm">Kết nối tài khoản Google để hỏi AI về PDF. Đăng nhập trong trình duyệt, rồi dán mã xác thực vào đây nếu được yêu cầu.</Text>
    <Text size="xs" c="dimmed">Ứng dụng đã có sẵn bộ kết nối AI. Bạn chỉ cần đăng nhập một lần; hạn mức sử dụng theo tài khoản của bạn.</Text>
    {error && <Alert color="red" role="alert">{error}</Alert>}
    {notice && <Alert color="teal" role="status">{notice}</Alert>}
    {configured && <Alert color="teal" variant="light" className={privateContentClassName}>
      <Text size="sm" fw={500}>
        {account ? `Tài khoản đang kết nối: ${account}` : "Đã kết nối tài khoản CLI."}
      </Text>
    </Alert>}
    <Group>
      <Button variant="secondary" loading={busy === "login"} disabled={!!busy || login} onClick={() => void run("login")}>{configured ? "Đăng nhập lại" : "Kết nối Google"}</Button>
      {login && <Button variant="secondary" disabled={!!busy} onClick={() => void run("cancel")}>Hủy đăng nhập</Button>}
    </Group>
    {login && <Text size="sm" role="status">Đang chờ hoàn tất đăng nhập… Kết nối sẽ tự lưu khi thành công.</Text>}
    {status && login && <>
      {status.authUrl && <Button variant="secondary" onClick={() => {
        void invoke("ai_cli_open_login").catch(err => setError(aiError(err)));
      }}>Mở trang đăng nhập</Button>}
      <details className={privateContentClassName}>
        <summary style={{ cursor: "pointer", fontSize: 12 }}>Chi tiết kết nối</summary>
        <ScrollArea h={150}><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 12 }}>{status.output.trim() || "Đang chờ phản hồi từ CLI…"}</pre></ScrollArea>
      </details>
    </>}
    {login && <Group align="flex-end">
      <PasswordInput className={privateContentClassName} style={{ flex: 1 }} label="Mã xác thực từ Google" autoComplete="off" value={code} maxLength={4000} onChange={event => setCode(event.currentTarget.value)}
        onKeyDown={event => { if (event.key === "Enter" && code.trim() && !busy) { event.preventDefault(); void run("input"); } }} />
      <Button disabled={!!busy || !code.trim()} loading={busy === "input"} onClick={() => void run("input")}>Gửi mã</Button>
    </Group>}
    {configured && !login && <Stack gap="sm">
      <Group align="flex-end" wrap="wrap">
        <Select
          style={{ flex: 1, minWidth: 180 }}
          label="Model"
          value={selectedModel}
          data={(models.some(m => m.id === selectedModel) ? models : [...models, { id: selectedModel, name: selectedModel }]).map(m => ({ value: m.id, label: m.name }))}
          allowDeselect={false}
          disabled={!!busy || modelsLoading}
          searchable={false}
          onChange={value => { if (value && value !== selectedModel) void selectModel(value, selectedEffort); }}
        />
        <Button variant="secondary" size="sm" loading={modelsLoading} disabled={!!busy} onClick={() => void loadAccountAndModels()}>
          Tải lại model
        </Button>
      </Group>
      <Select
        label="Mức suy luận"
        value={selectedEffort}
        data={EFFORT_OPTIONS}
        allowDeselect={false}
        disabled={!!busy}
        searchable={false}
        onChange={value => { if (value && value !== selectedEffort) void selectModel(selectedModel, value); }}
      />
    </Stack>}
    <Text size="xs" c="dimmed">Các trang PDF cần đọc được gửi tới dịch vụ AI bạn chọn. Kiểm tra kết nối sẽ dùng một lượt trong hạn mức AI.</Text>
    <Group justify="space-between">
      <Button variant="secondary" accent="danger" disabled={!!busy || !configured || login} onClick={() => void run("remove")}>Ngắt kết nối</Button>
      <Group>
        <Button variant="secondary" disabled={!!busy || login || !configured} loading={busy === "test"} onClick={() => void run("test")}>Kiểm tra kết nối</Button>
      </Group>
    </Group>
  </Stack>;
}
