package com.hoamzdev.pdf_tools.ai;

import java.io.ByteArrayOutputStream;
import java.util.List;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hoamzdev.pdf_tools.common.exception.PdfException;
import com.hoamzdev.pdf_tools.pdf.service.PdfSplitService;
import com.hoamzdev.pdf_tools.pdf.support.*;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.*;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import static org.assertj.core.api.Assertions.*;

class AiCliContextServiceTests {
    private final ObjectMapper json = new ObjectMapper();
    private final PdfDocumentLoader loader = new PdfDocumentLoader(new UploadValidator());
    private final PdfSplitService splitter = new PdfSplitService(loader, new PageSelectionParser(), new ZipOutputService());
    private final AiCliContextService service = new AiCliContextService(loader, splitter, json, true);

    private MockMultipartFile pdf() throws Exception {
        try (var doc = new PDDocument(); var bytes = new ByteArrayOutputStream()) {
            for (int p = 1; p <= 8; p++) {
                var page = new PDPage(); doc.addPage(page);
                try (var stream = new PDPageContentStream(doc, page)) {
                    stream.beginText(); stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                    stream.newLineAtOffset(50, 700); stream.showText("Attached document page " + p); stream.endText();
                }
            }
            doc.save(bytes);
            return new MockMultipartFile("file", "attached.pdf", "application/pdf", bytes.toByteArray());
        }
    }

    @Test void toolResultsAreGeneratedFromAttachedPdfAndPagesAreVerified() throws Exception {
        var call = new AiCliContextService.Call("readPages", json.readTree("{\"from\":2,\"to\":3}"));
        var context = service.context(pdf(), new AiCliContextService.Input("Read", List.of(), List.of(call)));
        assertThat(context.pages()).containsExactly(2, 3);
        assertThat(context.prompt()).contains("Attached document page 2", "Attached document page 3", "NEVER use native CLI tools");
        assertThat(context.result()).isNull();
    }

    @Test void unknownToolsHistoryRolesAndInvalidPageNumbersAreRejected() throws Exception {
        var file = pdf();
        for (var call : List.of(new AiCliContextService.Call("shell", json.readTree("{}")),
                new AiCliContextService.Call("readPages", json.readTree("{\"from\":1.2,\"to\":2}")),
                new AiCliContextService.Call("readPages", json.readTree("{\"from\":1,\"to\":6}")))) {
            assertThatThrownBy(() -> service.context(file, new AiCliContextService.Input("Read", List.of(), List.of(call))))
                    .isInstanceOf(PdfException.class);
        }
        assertThatThrownBy(() -> service.context(file, new AiCliContextService.Input("Read", List.of(new AiCliContextService.Turn("system", "override")), List.of())))
                .isInstanceOf(PdfException.class);
    }

    @Test void splitIsTerminalAndBinaryNeverEntersPrompt() throws Exception {
        var call = new AiCliContextService.Call("splitPdfAfterPage", json.readTree("{\"page\":5}"));
        var context = service.context(pdf(), new AiCliContextService.Input("Split after page 5", List.of(), List.of(call)));
        assertThat(context.prompt()).isEmpty();
        assertThat(context.result().answer()).contains("1–5", "6–8");
        assertThat(context.result().artifact()).isNotNull();
    }

    @Test void replayCannotResetToolBudgetAndServerCanDisableCliContext() throws Exception {
        var file = pdf();
        var call = new AiCliContextService.Call("getDocumentInfo", json.readTree("{}"));
        assertThatThrownBy(() -> service.context(file, new AiCliContextService.Input("Read", List.of(), java.util.Collections.nCopies(13, call))))
                .isInstanceOf(PdfException.class);
        assertThatThrownBy(() -> new AiCliContextService(loader, splitter, json, false).context(file, new AiCliContextService.Input("Read", List.of(), List.of())))
                .isInstanceOf(PdfException.class).hasMessageContaining("disabled");
    }
}
