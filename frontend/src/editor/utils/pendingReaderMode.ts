let pending = false;

export function requestReaderMode(): void {
  pending = true;
}

export function consumeReaderModeRequest(): boolean {
  if (!pending) return false;
  pending = false;
  return true;
}

let fromPreference = false;

export function markReaderModeFromPreference(): void {
  fromPreference = true;
}

export function consumeReaderModeFromPreference(): boolean {
  if (!fromPreference) return false;
  fromPreference = false;
  return true;
}
