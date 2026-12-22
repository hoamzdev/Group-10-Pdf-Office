
export const qk = {
  adminSection: (sectionName: string) =>
    ["editor", "adminSection", sectionName] as const,
  
  adminUsers: () => ["editor", "adminUsers"] as const,
  appConfig: () => ["editor", "appConfig"] as const,
  endpointsAvailability: () => ["editor", "endpointsAvailability"] as const,
  endpointEnabled: (endpoint: string) =>
    ["editor", "endpointEnabled", endpoint] as const,
  footerInfo: () => ["editor", "footerInfo"] as const,
  formDetectionModelStatus: () =>
    ["editor", "formDetectionModelStatus"] as const,
  groupEnabled: (group: string) => ["editor", "groupEnabled", group] as const,
  signingSessions: (userId: string | null) =>
    ["editor", "signingSessions", userId] as const,
  
  paygWallet: () => ["editor", "paygWallet"] as const,
  
  portalAccess: (userId: string | null) =>
    ["editor", "portalAccess", userId] as const,
  
  processingFolderCounts: (recordId: string) =>
    ["editor", "processingFolderCounts", recordId] as const,
  
  processingFolders: () => ["editor", "processingFolders"] as const,
  
  processingFolderFiles: (recordId: string) =>
    ["editor", "processingFolderFiles", recordId] as const,
  
  processingFolderRuns: (policyId: string) =>
    ["editor", "processingFolderRuns", policyId] as const,
  teamDetails: (teamId: number) => ["editor", "teamDetails", teamId] as const,
  teams: () => ["editor", "teams"] as const,
  toolRecommendations: (context: string, limit: number, completions: number) =>
    ["editor", "toolRecommendations", context, limit, completions] as const,
  users: () => ["editor", "users"] as const,
  
  legacySubscriptions: (userId: string | null) =>
    ["editor", "legacySubscriptions", userId] as const,
} as const;
