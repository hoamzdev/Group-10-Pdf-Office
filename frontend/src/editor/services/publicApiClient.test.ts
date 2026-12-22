import { describe, expect, it, vi } from "vitest";
import type { AxiosInstance } from "axios";
import { getAuthHeaders, setupApiInterceptors } from "./apiClientSetup";
vi.mock("@editor/services/apiClientSetup.core", () => ({
  setupApiInterceptors: vi.fn(),
}));
vi.mock("@editor/services/operationRouter", () => ({
  operationRouter: { getBaseUrl: async () => "https://pdf.example" },
}));

describe("public PDF transport", () => {
  it("never sends a legacy app JWT or cookies to the API", async () => {
    const use = vi.fn();
    const client = {
      interceptors: { request: { use } },
    } as unknown as AxiosInstance;
    localStorage.setItem("hvh_jwt", "legacy-private-token");
    setupApiInterceptors(client);
    const request = await use.mock.calls[0][0]({
      url: "/api/v1/general/rotate-pdf",
      headers: { Authorization: "Bearer legacy-private-token" },
      withCredentials: true,
    });
    expect(request.url).toBe("https://pdf.example/api/v1/general/rotate-pdf");
    expect(request.headers).not.toHaveProperty("Authorization");
    expect(request.withCredentials).toBe(false);
    expect(await getAuthHeaders()).toEqual({});
    localStorage.removeItem("hvh_jwt");
  });
});
