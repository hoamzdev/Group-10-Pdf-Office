package com.hoamzdev.pdf_tools.system.controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SystemController {
    @GetMapping("/api/v1/info/status")
    public Map<String, String> status() { return Map.of("status", "UP"); }

    @GetMapping("/api/v1/proprietary/ui-data/login")
    public Map<String, Object> loginUiData(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        var data = new LinkedHashMap<String, Object>();
        data.put("enableLogin", false);
        data.put("securityEnabled", false);
        data.put("providerList", Map.of());
        data.put("ssoAutoLogin", false);
        data.put("firstTimeSetup", false);
        data.put("showDefaultCredentials", false);
        data.put("defaultSignIn", false);
        data.put("languages", List.of("vi-VN"));
        return data;
    }

    @GetMapping("/api/v1/config/app-config")
    public Map<String, Object> appConfig(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        var data = new LinkedHashMap<String, Object>();
        data.put("appNameNavbar", "HVH PDF");
        data.put("dependenciesReady", true);
        data.put("activeSecurity", false);
        data.put("enableLogin", false);
        
        data.put("setupCompleted", true);
        data.put("isNewServer", false);
        data.put("isNewUser", false);
        data.put("isAdmin", false);
        data.put("enableOAuth", false);
        data.put("honorOwnerPasswords", true);
        data.put("blockSignedPdfEdits", true);
        data.put("languages", List.of("vi-VN"));
        for (String capability : List.of("enableSaml", "SSOAutoLogin", "storageEnabled", "storageSharingEnabled",
                "storageShareLinksEnabled", "storageShareEmailEnabled", "storageGroupSigningEnabled",
                "accountLinkAvailable", "cloudOfficeConversion", "premiumEnabled", "runningProOrHigher",
                "runningEE", "paygEnabled", "enableAnalytics", "enablePosthog", "enableScarf", "enableFeedback",
                "enableMobileScanner", "enableMobileSignature", "googleDriveEnabled", "aiEngineEnabled",
                "googleDriveAccountConnections", "microsoftAccountConnections", "enableEmailInvites")) {
            data.put(capability, false);
        }
        return data;
    }

    @GetMapping("/api/v1/ui-data/footer-info")
    public Map<String, Boolean> footerInfo() { return Map.of("analyticsEnabled", false); }

}
