
export function LoadingFallback() {
  return (
    <div className="app-boot" role="status" aria-live="polite">
      <strong>HVH PDF</strong>
      <span className="app-boot__spinner" aria-hidden="true" />
      <p>Đang mở không gian làm việc…</p>
    </div>
  );
}
