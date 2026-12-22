export interface AppConfig {
  baseUrl?: string;
  contextPath?: string;
  serverPort?: number;
  frontendUrl?: string;
  appNameNavbar?: string;
  languages?: string[];
  defaultLocale?: string;
  enableLogin?: boolean;
  honorOwnerPasswords?: boolean;
  blockSignedPdfEdits?: boolean;
  showSettingsWhenNoLogin?: boolean;
  enableEmailInvites?: boolean;
  enableOAuth?: boolean;
  enableSaml?: boolean;
  isAdmin?: boolean;
  shouldShowUpdate?: boolean;
  enableAlphaFunctionality?: boolean;
  cloudOfficeConversion?: boolean;
  enableAnalytics?: boolean | null;
  enablePosthog?: boolean | null;
  enableScarf?: boolean | null;
  enableDesktopInstallSlide?: boolean;
  
  enableEasterEggs?: boolean;
  enableFeedback?: boolean;
  premiumEnabled?: boolean;
  premiumKey?: string;
  paygEnabled?: boolean;
  
  accountLinkAvailable?: boolean;
  termsAndConditions?: string;
  privacyPolicy?: string;
  cookiePolicy?: string;
  impressum?: string;
  accessibilityStatement?: string;
  runningProOrHigher?: boolean;
  runningEE?: boolean;
  license?: string;
  SSOAutoLogin?: boolean;
  serverCertificateEnabled?: boolean;
  hardwareSigningAvailable?: boolean;
  enableMobileScanner?: boolean;
  enableMobileSignature?: boolean;
  mobileScannerConvertToPdf?: boolean;
  mobileScannerImageResolution?: string;
  mobileScannerPageFormat?: string;
  mobileScannerStretchToFit?: boolean;
  appVersion?: string;
  machineType?: string;
  activeSecurity?: boolean;
  dependenciesReady?: boolean;
  error?: string;
  isNewServer?: boolean;
  
  setupCompleted?: boolean;
  isNewUser?: boolean;
  
  defaultToolPanelMode?: "sidebar" | "fullscreen";
  
  defaultStartupView?: "tools" | "read";
  defaultHideUnavailableTools?: boolean;
  defaultHideUnavailableConversions?: boolean;
  storageEnabled?: boolean;
  storageSharingEnabled?: boolean;
  storageShareLinksEnabled?: boolean;
  storageShareEmailEnabled?: boolean;
  storageGroupSigningEnabled?: boolean;
  hideDisabledToolsGoogleDrive?: boolean;
  hideDisabledToolsMobileQRScanner?: boolean;
  googleDriveEnabled?: boolean;
  googleDriveClientId?: string;
  googleDriveApiKey?: string;
  googleDriveAppId?: string;
  googleDriveAccountConnections?: boolean;
  microsoftAccountConnections?: boolean;
  timestampDefaultTsaUrl?: string;
  timestampCustomTsaUrls?: string[];
  timestampTsaPresets?: { label: string; url: string }[];
  aiEngineEnabled?: boolean;
  aiFeatures?: {
    chat?: boolean;
    documentQuestions?: boolean;
    createPdf?: boolean;
    mathAuditor?: boolean;
    pdfComment?: boolean;
    classify?: boolean;
  };
}

export type AppConfigBootstrapMode = "blocking" | "non-blocking";
