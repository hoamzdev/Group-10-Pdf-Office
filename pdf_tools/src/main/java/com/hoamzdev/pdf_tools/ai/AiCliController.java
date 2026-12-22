package com.hoamzdev.pdf_tools.ai;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hoamzdev.pdf_tools.common.exception.PdfException;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/ai/cli")
public class AiCliController {
    private final AiCliContextService context;
    private final ObjectMapper json;
    public AiCliController(AiCliContextService context, ObjectMapper json) { this.context = context; this.json = json; }

    @PostMapping(value = "/context", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public AiCliContextService.Context context(@RequestParam MultipartFile file, @RequestParam String request,
            HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        if (request.length() > 500000) throw PdfException.badRequest("ai_request_limit", "Chat request is too large.");
        try { return context.context(file, json.readValue(request, AiCliContextService.Input.class)); }
        catch (JsonProcessingException ex) { throw PdfException.badRequest("invalid_ai_request", "Invalid CLI request."); }
    }
}
