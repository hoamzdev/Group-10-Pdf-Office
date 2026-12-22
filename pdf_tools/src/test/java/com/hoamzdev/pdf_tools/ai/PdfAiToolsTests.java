package com.hoamzdev.pdf_tools.ai;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.zip.ZipInputStream;
import com.hoamzdev.pdf_tools.common.exception.PdfException;
import com.hoamzdev.pdf_tools.pdf.service.PdfSplitService;
import com.hoamzdev.pdf_tools.pdf.support.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.*;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import static org.assertj.core.api.Assertions.*;

class PdfAiToolsTests {
    private final PdfDocumentLoader loader = new PdfDocumentLoader(new UploadValidator());
    private final PdfSplitService splitter = new PdfSplitService(loader, new PageSelectionParser(), new ZipOutputService());

    private MockMultipartFile pdf(String word) throws Exception {
        try (var doc = new PDDocument(); var out = new ByteArrayOutputStream()) {
            for (int i = 1; i <= 8; i++) {
                var page = new PDPage(); doc.addPage(page);
                try (var stream = new PDPageContentStream(doc, page)) {
                    stream.beginText(); stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                    stream.newLineAtOffset(50, 700); stream.showText(word + " page " + i); stream.endText();
                }
            }
            doc.save(out);
            return new MockMultipartFile("file", "document.pdf", "application/pdf", out.toByteArray());
        }
    }

    @Test void readAndSearchAreBoundToOneDocumentAndExposeOnlyVerifiedPages() throws Exception {
        var first = pdf("Alpha"); var second = pdf("Beta");
        try (var a = loader.open(first); var b = loader.open(second)) {
            var toolsA = new PdfAiTools(a, first, loader, splitter);
            var toolsB = new PdfAiTools(b, second, loader, splitter);
            assertThat(toolsA.readPages(3, 4)).extracting(PdfAiTools.PageText::text).allMatch(text -> text.contains("Alpha"));
            assertThat(toolsA.referencedPages()).containsExactly(3, 4);
            assertThat(toolsB.searchDocument("alpha")).isEmpty();
            assertThat(toolsB.searchDocument("BETA")).hasSize(8);
            assertThatThrownBy(() -> toolsA.readPages(1, 6)).isInstanceOf(PdfException.class);
            assertThatThrownBy(() -> toolsA.readPages(0, 1)).isInstanceOf(PdfException.class);
        }
    }

    @Test void splitAfterFiveCreatesFiveAndThreePageOutputsWithoutReturningBytesToModel() throws Exception {
        var file = pdf("Source");
        try (var document = loader.open(file)) {
            var tools = new PdfAiTools(document, file, loader, splitter);
            String result = tools.splitPdfAfterPage(5);
            assertThat(result).contains("1–5", "6–8").doesNotContain("UEsDB");
            List<Integer> counts = new ArrayList<>();
            try (var zip = new ZipInputStream(new ByteArrayInputStream(Base64.getDecoder().decode(tools.artifact().base64())))) {
                while (zip.getNextEntry() != null) {
                    try (var output = Loader.loadPDF(zip.readAllBytes())) { counts.add(output.getNumberOfPages()); }
                }
            }
            assertThat(counts).containsExactly(5, 3);
            assertThat(document.getNumberOfPages()).isEqualTo(8);
            var artifact = tools.artifact();
            tools.splitPdfAfterPage(5);
            assertThat(tools.artifact()).isSameAs(artifact);
        }
    }

    @Test void invalidSplitAndToolBudgetAreRejected() throws Exception {
        var file = pdf("Source");
        try (var document = loader.open(file)) {
            var tools = new PdfAiTools(document, file, loader, splitter);
            assertThatThrownBy(() -> tools.splitPdfAfterPage(8)).isInstanceOf(PdfException.class);
            assertThatThrownBy(() -> tools.splitPdfAfterPage(-1)).isInstanceOf(PdfException.class);
            for (int i = 0; i < 10; i++) tools.getDocumentInfo();
            assertThatThrownBy(tools::getDocumentInfo).isInstanceOf(PdfException.class).hasMessageContaining("Too many");
            assertThat(tools.artifact()).isNull();
        }
    }
}
