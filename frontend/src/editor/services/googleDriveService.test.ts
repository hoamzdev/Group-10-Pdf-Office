import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  fetch: vi.fn(),
  download: vi.fn(),
  list: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));
vi.mock("@editor/services/googleDriveTransport", () => ({
  googleDriveFetch: mocks.fetch,
}));
vi.mock("@editor/services/googleDriveService.core", () => ({
  GOOGLE_DRIVE_FOLDER_MIME: "application/vnd.google-apps.folder",
  downloadGoogleDriveFile: mocks.download,
  listGoogleDriveFiles: mocks.list,
  uploadGoogleDriveFile: mocks.upload,
}));

let drive: typeof import("@editor/services/googleDriveService");
beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  for (const mock of Object.values(mocks)) mock.mockReset();
  vi.stubEnv(
    "VITE_GOOGLE_DRIVE_DESKTOP_CLIENT_ID",
    "desktop.apps.googleusercontent.com",
  );
  vi.stubEnv("VITE_GOOGLE_DRIVE_DESKTOP_CLIENT_SECRET", "desktop-secret");
  mocks.invoke.mockResolvedValue({
    accessToken: "native-token",
    expiresIn: 3600,
    pickedFileIds: ["one", "two"],
  });
  drive = await import("@editor/services/googleDriveService");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("desktop Google Drive per-file access", () => {
  it("uses one drive.file session for browsing and upload", async () => {
    expect(await drive.authorizeGoogleDrive()).toBe("native-token");
    const file = new File(["pdf"], "a.pdf");
    await drive.uploadGoogleDriveFile(file, "native-token");
    expect(await drive.authorizeGoogleDrive()).toBe("native-token");
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.invoke).toHaveBeenCalledWith(
      "google_drive_authorize",
      expect.objectContaining({ pickFiles: false, writeAccess: true }),
    );
    expect(mocks.upload).toHaveBeenCalledWith(file, "native-token", undefined);
  });
  it("opens the system picker and reuses the resulting file-scoped grant", async () => {
    const selected = await drive.selectGoogleDriveFiles();
    expect(selected.docs.map((doc) => doc.id)).toEqual(["one", "two"]);
    expect(mocks.invoke).toHaveBeenCalledWith(
      "google_drive_authorize",
      expect.objectContaining({ pickFiles: true, foldersOnly: false }),
    );
    expect(await drive.authorizeGoogleDrive()).toBe(selected.accessToken);
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
  });
  it("uses the selected folder grant without reverting to a broad read token", async () => {
    await drive.authorizeGoogleDrive();
    mocks.invoke.mockResolvedValueOnce({
      accessToken: "folder-token",
      expiresIn: 3600,
      pickedFileIds: ["folder"],
    });
    const selected = await drive.selectGoogleDriveFiles(true);
    expect(selected.docs[0]).toMatchObject({
      id: "folder",
      mimeType: "application/vnd.google-apps.folder",
    });
    expect(await drive.authorizeGoogleDrive()).toBe("folder-token");
    await drive.uploadGoogleDriveFile(
      new File(["pdf"], "a.pdf"),
      selected.accessToken,
      "folder",
    );
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.any(File),
      "folder-token",
      "folder",
    );
    expect(mocks.invoke).toHaveBeenCalledTimes(2);
  });
  it("discards all legacy read/combined-scope sessions on upgrade", async () => {
    for (const key of [
      "hvh.googleDriveSession",
      "hvh.googleDriveSessions.v2",
    ]) {
      localStorage.setItem(
        key,
        JSON.stringify({
          read: { accessToken: "broad-read", expiresAt: Date.now() + 3600000 },
          file: { accessToken: "old-file", expiresAt: Date.now() + 3600000 },
        }),
      );
    }
    expect(drive.isGoogleDriveConnected()).toBe(false);
    expect(await drive.authorizeGoogleDrive()).toBe("native-token");
    expect(localStorage.getItem("hvh.googleDriveSession")).toBeNull();
    expect(localStorage.getItem("hvh.googleDriveSessions.v2")).toBeNull();
  });
  it("refreshes the file-scoped session after an expired transfer", async () => {
    mocks.invoke.mockResolvedValueOnce({
      accessToken: "file-token",
      refreshToken: "file-refresh",
      expiresIn: 3600,
      pickedFileIds: [],
    });
    await drive.authorizeGoogleDrive();
    mocks.upload.mockRejectedValueOnce(new Error("401"));
    await expect(
      drive.uploadGoogleDriveFile(new File(["pdf"], "a.pdf"), "file-token"),
    ).rejects.toThrow("401");
    mocks.invoke.mockResolvedValueOnce({
      accessToken: "refreshed-file",
      expiresIn: 3600,
      pickedFileIds: [],
    });
    expect(await drive.authorizeGoogleDrive()).toBe("refreshed-file");
    expect(mocks.invoke).toHaveBeenLastCalledWith(
      "google_drive_refresh",
      expect.objectContaining({ refreshToken: "file-refresh" }),
    );
  });
  it("revokes the Drive grant independently of application accounts", async () => {
    await drive.authorizeGoogleDrive();
    mocks.fetch.mockResolvedValueOnce({ ok: true });
    await drive.disconnectGoogleDrive();
    expect(mocks.fetch).toHaveBeenCalledWith(
      "https://oauth2.googleapis.com/revoke",
      expect.objectContaining({ method: "POST", body: "token=native-token" }),
    );
    expect(drive.isGoogleDriveConnected()).toBe(false);
    expect(localStorage.getItem("hvh.googleDriveSessions.v3.file")).toBeNull();
  });
});
