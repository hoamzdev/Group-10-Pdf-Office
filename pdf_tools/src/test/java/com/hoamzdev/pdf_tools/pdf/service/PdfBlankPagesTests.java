package com.hoamzdev.pdf_tools.pdf.service;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.zip.ZipInputStream;

import com.hoamzdev.pdf_tools.common.exception.PdfException;
import com.hoamzdev.pdf_tools.config.properties.PdfProperties;
import com.hoamzdev.pdf_tools.pdf.support.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.*;

class PdfBlankPagesTests {
    @TempDir Path temp;

    private PdfContentService service() {
        return new PdfContentService(new PdfDocumentLoader(new UploadValidator()),
                new PageSelectionParser(), new ZipOutputService(),
                new TempWorkspaceService(new PdfProperties(temp, java.util.List.of())));
    }

    private MockMultipartFile input(boolean content, boolean blank, boolean inherited) throws Exception {
        try (var doc = new PDDocument(); var out = new ByteArrayOutputStream()) {
            if (content) {
                var page = new PDPage();
                doc.addPage(page);
                var image = new BufferedImage(20, 20, BufferedImage.TYPE_INT_RGB);
                var graphics = image.createGraphics();
                graphics.setColor(Color.RED);
                graphics.fillRect(0, 0, 20, 20);
                graphics.dispose();
                try (var stream = new PDPageContentStream(doc, page)) {
                    stream.beginText();
                    stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 24);
                    stream.newLineAtOffset(50, 600);
                    stream.showText("Keep this content");
                    stream.endText();
                    stream.drawImage(LosslessFactory.createFromImage(doc, image), 50, 400, 100, 100);
                }
                if (inherited) {
                    doc.getPages().getCOSObject().setItem(COSName.RESOURCES, page.getResources());
                    page.getCOSObject().removeItem(COSName.RESOURCES);
                }
            }
            if (blank) doc.addPage(new PDPage());
            doc.save(out);
            return new MockMultipartFile("fileInput", "mixed.pdf", "application/pdf", out.toByteArray());
        }
    }

    private Map<String, byte[]> unzip(byte[] bytes) throws Exception {
        var entries = new LinkedHashMap<String, byte[]>();
        try (var zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            for (var entry = zip.getNextEntry(); entry != null; entry = zip.getNextEntry()) {
                entries.put(entry.getName(), zip.readAllBytes());
            }
        }
        return entries;
    }

    @Test void defaultOutputPreservesInheritedTextAndImageAndExcludesBlankPages() throws Exception {
        var entries = unzip(service().removeBlankPages(input(true, true, true), 10, 99.9f));
        assertThat(entries.keySet()).containsExactly("mixed_non_blank.pdf");
        try (var doc = Loader.loadPDF(entries.values().iterator().next())) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
            assertThat(new PDFTextStripper().getText(doc)).contains("Keep this content");
            var rendered = new PDFRenderer(doc).renderImageWithDPI(0, 72);
            assertThat(rendered.getRGB(80, rendered.getHeight() - 450) & 0xffffff).isEqualTo(0xff0000);
        }
    }

    @Test void includesDiscardedPagesOnlyWhenRequested() throws Exception {
        var entries = unzip(service().removeBlankPages(input(true, true, false), 10, 99.9f, true));
        assertThat(entries.keySet()).containsExactly("mixed_non_blank.pdf", "mixed_blank_pages.pdf");
        try (var doc = Loader.loadPDF(entries.get("mixed_blank_pages.pdf"))) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
            assertThat(new PDFTextStripper().getText(doc)).isBlank();
        }
    }

    @Test void noBlankPagesKeepsContent() throws Exception {
        var entries = unzip(service().removeBlankPages(input(true, false, false), 10, 99.9f));
        assertThat(entries).hasSize(1);
        try (var doc = Loader.loadPDF(entries.values().iterator().next())) {
            assertThat(new PDFTextStripper().getText(doc)).contains("Keep this content");
        }
    }

    @Test void allBlankPagesDoesNotProduceABlankResult() throws Exception {
        var file = input(false, true, false);
        assertThatThrownBy(() -> service().removeBlankPages(file, 10, 99.9f))
                .isInstanceOfSatisfying(PdfException.class,
                        ex -> assertThat(ex.getCode()).isEqualTo("all_pages_blank"));
    }
}
