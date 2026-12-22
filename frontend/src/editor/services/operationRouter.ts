import i18n from "@editor/i18n";
import {
  isLocalProcessingOnly,
  requiresOffDeviceProcessing,
  documentPrivacyError,
} from "@editor/services/documentPrivacyService";
import {
  connectionModeService,
  type ConnectionMode,
} from "@editor/services/connectionModeService";
import { tauriBackendService } from "@editor/services/tauriBackendService";
import { endpointAvailabilityService } from "@editor/services/endpointAvailabilityService";
import { selfHostedServerMonitor } from "@editor/services/selfHostedServerMonitor";
import {
  CONVERSION_ENDPOINTS,
  ENDPOINT_NAMES,
} from "@editor/constants/convertConstants";

export type ExecutionTarget = "local" | "remote";

export function executionTargetFor(mode: ConnectionMode): ExecutionTarget {
  return mode === "local" ? "local" : "remote";
}

export class OperationRouter {
  private static instance: OperationRouter;

  static getInstance(): OperationRouter {
    if (!OperationRouter.instance) {
      OperationRouter.instance = new OperationRouter();
    }
    return OperationRouter.instance;
  }

  private isServerAutomationEndpoint(endpoint = ""): boolean {
    const path = endpoint.startsWith("http")
      ? new URL(endpoint).pathname
      : endpoint;
    return /^\/api\/v1\/(policies|processing-folders|automation|pipeline)(?:[/?]|$)/.test(
      path,
    );
  }

  async getConnectedServerBaseUrl(): Promise<string> {
    if (await isLocalProcessingOnly()) throw documentPrivacyError();
    const mode = await connectionModeService.getCurrentMode();
    if (mode === "local") {
      throw new Error(
        i18n.t(
          "localMode.automationUnavailable",
          "Connect to a server to use processing folders and pipelines.",
        ),
      );
    }
    const url = (await connectionModeService.getServerConfig())?.url;
    if (!url) throw new Error("Server configuration not found");
    return url.replace(/\/$/, "");
  }

  async getExecutionTarget(): Promise<ExecutionTarget> {
    return executionTargetFor(await connectionModeService.getCurrentMode());
  }

  private isToolEndpoint(endpoint: string): boolean {
    const toolPatterns = [
      /^\/api\/v1\/general\//,
      /^\/api\/v1\/convert\//,
      /^\/api\/v1\/misc\//,
      /^\/api\/v1\/security\//,
      /^\/api\/v1\/filter\//,
      /^\/api\/v1\/multi-tool\//,
      /^\/api\/v1\/ui-data\//, // UI data endpoints for tools (e.g., OCR languages)
    ];

    return toolPatterns.some((pattern) => pattern.test(endpoint));
  }

  private extractEndpointName(endpoint: string): string {
    
    const uiDataMatch = endpoint.match(/^\/api\/v1\/ui-data\/(.+)$/);
    if (uiDataMatch) {
      return uiDataMatch[1];
    }

    if (endpoint.startsWith("/api/v1/convert/")) {
      
      for (const [key, path] of Object.entries(CONVERSION_ENDPOINTS)) {
        if (path === endpoint) {
          
          return ENDPOINT_NAMES[key as keyof typeof ENDPOINT_NAMES];
        }
      }
      
      const convertMatch = endpoint.match(
        /^\/api\/v1\/convert\/([^/]+)\/([^/]+)$/,
      );
      if (convertMatch) {
        const [, from, to] = convertMatch;
        return `${from}-to-${to}`;
      }
    }

    const toolMatch = endpoint.match(
      /^\/api\/v1\/(?:general|misc|security|filter|multi-tool)\/(.+)$/,
    );
    if (toolMatch) {
      return toolMatch[1];
    }

    return endpoint;
  }

  private capabilityKey(operation: string, endpointName?: string): string {
    return endpointName || this.extractEndpointName(operation);
  }

  async getBaseUrl(operation?: string, endpointName?: string): Promise<string> {
    if (await isLocalProcessingOnly()) {
      if (operation && requiresOffDeviceProcessing(operation))
        throw documentPrivacyError();
      const localUrl = tauriBackendService.getBackendUrl();
      if (!localUrl)
        throw new Error(
          "Backend URL not available - backend may still be starting",
        );
      if (
        operation &&
        this.isToolEndpoint(operation) &&
        !(await endpointAvailabilityService.isEndpointSupportedLocally(
          this.capabilityKey(operation, endpointName),
          localUrl,
        ))
      ) {
        throw documentPrivacyError();
      }
      return localUrl.replace(/\/$/, "");
    }
    if (this.isServerAutomationEndpoint(operation)) {
      return this.getConnectedServerBaseUrl();
    }
    const mode = await connectionModeService.getCurrentMode();

    if (mode === "local") {
      if (operation && this.isToolEndpoint(operation)) {
        const endpointToCheck = this.capabilityKey(operation, endpointName);
        const backendUrl = tauriBackendService.getBackendUrl();
        if (backendUrl) {
          const supportedLocally =
            await endpointAvailabilityService.isEndpointSupportedLocally(
              endpointToCheck,
              backendUrl,
            );
          if (!supportedLocally) {
            
            window.dispatchEvent(
              new CustomEvent("appConfig:navigate", {
                detail: { key: "connectionMode" },
              }),
            );
            throw new Error(
              i18n.t(
                "localMode.toolUnavailable",
                "This tool requires a self-hosted server connection.",
              ),
            );
          }
        }
      }
      const backendUrl = tauriBackendService.getBackendUrl();
      if (!backendUrl) {
        throw new Error(
          "Backend URL not available - backend may still be starting",
        );
      }
      return backendUrl.replace(/\/$/, "");
    }

    if (mode === "selfhosted" && operation && this.isToolEndpoint(operation)) {
      const { status } = selfHostedServerMonitor.getSnapshot();
      if (status === "offline") {
        const endpointToCheck = this.capabilityKey(operation, endpointName);
        const localUrl = tauriBackendService.getBackendUrl();
        if (localUrl) {
          const supportedLocally =
            await endpointAvailabilityService.isEndpointSupportedLocally(
              endpointToCheck,
              localUrl,
            );
          if (supportedLocally) {
            console.debug(
              `[operationRouter] Self-hosted server offline, routing ${operation} to local backend`,
            );
            return localUrl.replace(/\/$/, "");
          }
        }
        throw new Error(
          i18n.t(
            "selfHosted.offline.toolNotAvailableLocally",
            'Your HVH PDF server is offline and "{{endpoint}}" is not available on the local backend.',
            { endpoint: endpointToCheck },
          ),
        );
      }
    }

    const target = await this.getExecutionTarget();

    if (target === "local") {
      
      const backendUrl = tauriBackendService.getBackendUrl();
      if (!backendUrl) {
        throw new Error(
          "Backend URL not available - backend may still be starting",
        );
      }
      
      return backendUrl.replace(/\/$/, "");
    }

    const serverConfig = await connectionModeService.getServerConfig();
    if (!serverConfig) {
      console.warn("No server config found");
      throw new Error("Server configuration not found");
    }

    return serverConfig.url.replace(/\/$/, "");
  }

  async isSelfHostedMode(): Promise<boolean> {
    const mode = await connectionModeService.getCurrentMode();
    return mode === "selfhosted";
  }

  async isSaaSMode(): Promise<boolean> {
    return false;
  }

  async shouldSkipBackendReadyCheck(
    endpoint?: string,
    _endpointName?: string,
  ): Promise<boolean> {
    if (await isLocalProcessingOnly()) return false;
    if (this.isServerAutomationEndpoint(endpoint)) return true;
    if (endpoint?.startsWith("http")) return true;
    return false;
  }

  async willRouteToSaaS(_endpoint: string): Promise<boolean> {
    return false;
  }

  // Future enhancement: operation classification
  // private isSimpleOperation(operation: string): boolean {
  //   const simpleOperations = [
  //     'rotate',
  //     'merge',
  //     'split',
  //     'extract-pages',
  //     'remove-pages',
  //     'reorder-pages',
  //     'metadata',
  //   ];
  //   return simpleOperations.includes(operation);
  // }
}

export const operationRouter = OperationRouter.getInstance();
