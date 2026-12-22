package com.hoamzdev.pdf_tools.config;

import java.io.ByteArrayOutputStream;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PublicApiTests {
    @Autowired MockMvc mvc;

    @Test void startsWithoutDatabaseOrJwtAndAdvertisesNoLogin() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/config/app-config")).andExpect(status().isOk())
                .andExpect(jsonPath("$.enableLogin").value(false)).andExpect(jsonPath("$.activeSecurity").value(false))
                .andExpect(jsonPath("$.enableOAuth").value(false));
        mvc.perform(post("/api/v1/auth/login").contentType("application/json").content("{}"))
                .andExpect(status().isNotFound()).andExpect(header().doesNotExist("Set-Cookie"));
    }

    @Test void pdfProcessingRequiresNoBearerTokenOrSessionCookie() throws Exception {
        byte[] bytes;
        try (var doc = new PDDocument(); var out = new ByteArrayOutputStream()) {
            doc.addPage(new PDPage()); doc.save(out); bytes = out.toByteArray();
        }
        var file = new MockMultipartFile("fileInput", "example.pdf", "application/pdf", bytes);
        mvc.perform(multipart("/api/v1/general/rotate-pdf").file(file).param("angle", "90"))
                .andExpect(status().isOk()).andExpect(content().contentType("application/pdf"))
                .andExpect(header().doesNotExist("Set-Cookie"));
    }
}
