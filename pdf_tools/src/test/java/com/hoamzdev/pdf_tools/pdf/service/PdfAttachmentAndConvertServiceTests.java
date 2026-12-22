package com.hoamzdev.pdf_tools.pdf.service;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Semaphore;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import javax.imageio.ImageIO;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hoamzdev.pdf_tools.common.exception.PdfException;
import com.hoamzdev.pdf_tools.config.properties.LibreOfficeProperties;
import com.hoamzdev.pdf_tools.config.properties.PdfProperties;
import com.hoamzdev.pdf_tools.pdf.dto.PdfDtos.AttachmentInfo;
import com.hoamzdev.pdf_tools.pdf.support.LibreOfficeProcessRunner;
import com.hoamzdev.pdf_tools.pdf.support.LibreOfficeProfileFactory;
import com.hoamzdev.pdf_tools.pdf.support.PageSelectionParser;
import com.hoamzdev.pdf_tools.pdf.support.PdfDocumentLoader;
import com.hoamzdev.pdf_tools.pdf.support.TempWorkspaceService;
import com.hoamzdev.pdf_tools.pdf.support.UploadValidator;
import com.hoamzdev.pdf_tools.pdf.support.ZipOutputService;
import com.hoamzdev.pdf_tools.system.service.FontService;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PdfAttachmentAndConvertServiceTests {
    private static final Path PROJECT_PDF = Path.of("DINH_HUONG_KIEN_TRUC_PROJECT.pdf");
    private static final Path SAMPLE_PDF = Path.of("Sample.pdf");

    @TempDir
    Path tempDir;

    @Test
    void attachmentManagerCrudBatchAndCollisionGuardWork() throws IOException {
        var validator = new UploadValidator();
        var loader = new PdfDocumentLoader(validator);
        var zipService = new ZipOutputService();
        var attachmentService = new PdfAttachmentService(
                loader, validator, zipService, new ObjectMapper());

        byte[] projectBytes = Files.readAllBytes(PROJECT_PDF);
        var pdfUpload = new MockMultipartFile("fileInput", "arch.pdf", "application/pdf", projectBytes);
        var attA = new MockMultipartFile("attachments", "noteA.txt", "text/plain",
                "hello A".getBytes(StandardCharsets.UTF_8));
        var attB = new MockMultipartFile("attachments", "noteB.txt", "text/plain",
                "hello B".getBytes(StandardCharsets.UTF_8));

        byte[] withAtts = attachmentService.addAttachments(pdfUpload, List.of(attA, attB));
        var withAttsUpload = new MockMultipartFile("fileInput", "with-atts.pdf", "application/pdf", withAtts);

        List<AttachmentInfo> listed = attachmentService.listAttachments(withAttsUpload);
        assertThat(listed).extracting(AttachmentInfo::filename).containsExactlyInAnyOrder("noteA.txt", "noteB.txt");

        assertThatThrownBy(() -> attachmentService.renameAttachment(withAttsUpload, "noteA.txt", "noteB.txt"))
                .isInstanceOf(PdfException.class)
                .satisfies(ex -> assertThat(((PdfException) ex).getCode()).isEqualTo("attachment_already_exists"));

        byte[] renamed = attachmentService.renameAttachment(withAttsUpload, "noteA.txt", "noteA-new.txt");
        var renamedUpload = new MockMultipartFile("fileInput", "renamed.pdf", "application/pdf", renamed);
        assertThat(attachmentService.extractSingleAttachment(renamedUpload, "noteA-new.txt").bytes())
                .asString(StandardCharsets.UTF_8).isEqualTo("hello A");

        byte[] batched = attachmentService.applyBatchAttachmentOperations(
                renamedUpload,
                "{\"renames\":[{\"oldName\":\"noteA-new.txt\",\"newName\":\"final.txt\"}],\"deletions\":[\"noteB.txt\",\"missing.txt\"]}",
                null);
        var batchedUpload = new MockMultipartFile("fileInput", "batched.pdf", "application/pdf", batched);
        assertThat(attachmentService.listAttachments(batchedUpload))
                .extracting(AttachmentInfo::filename).containsExactly("final.txt");

        assertThat(unzip(attachmentService.extractAttachments(batchedUpload))).containsKey("final.txt");

        byte[] deleted = attachmentService.deleteAttachment(batchedUpload, "final.txt");
        assertThat(attachmentService.listAttachments(
                new MockMultipartFile("fileInput", "deleted.pdf", "application/pdf", deleted))).isEmpty();
    }

    @Test
    void textTableWordPresentationConversionsProduceValidOutputsOnSampleAndProjectPdf() throws IOException {
        var validator = new UploadValidator();
        var loader = new PdfDocumentLoader(validator);
        var textService = new PdfTextAndTableConvertService(loader, new PageSelectionParser());

        byte[] sampleBytes = Files.readAllBytes(Files.exists(SAMPLE_PDF) ? SAMPLE_PDF : PROJECT_PDF);
        var upload = new MockMultipartFile("fileInput", "sample.pdf", "application/pdf", sampleBytes);

        assertThat(new String(textService.pdfToTextOrRtf(upload, "txt"), StandardCharsets.UTF_8)).isNotBlank();
        assertThat(new String(textService.pdfToTextOrRtf(upload, "rtf"), StandardCharsets.US_ASCII))
                .startsWith("{\\rtf1");
        assertThat(new String(textService.pdfToCsv(upload, "1"), StandardCharsets.UTF_8)).isNotEmpty();
        assertThat(new String(textService.pdfToMarkdown(upload), StandardCharsets.UTF_8)).isNotBlank();
        assertThat(new String(textService.pdfToXml(upload), StandardCharsets.UTF_8)).contains("<document pages=");

        assertThat(unzip(textService.pdfToSpreadsheet(upload, "1"))).containsKey("xl/worksheets/sheet1.xml");
        assertThat(unzip(textService.pdfToWord(upload, "docx"))).containsKey("word/document.xml");
        assertThat(unzip(textService.pdfToPresentation(upload, "pptx"))).containsKey("ppt/slides/slide1.xml");

        assertThatThrownBy(() -> textService.pdfToWord(upload, "odt"))
                .isInstanceOf(PdfException.class)
                .satisfies(ex -> assertThat(((PdfException) ex).getStatus()).isEqualTo(HttpStatus.NOT_IMPLEMENTED));
        assertThatThrownBy(() -> textService.pdfToPresentation(upload, "odp"))
                .isInstanceOf(PdfException.class)
                .satisfies(ex -> assertThat(((PdfException) ex).getStatus()).isEqualTo(HttpStatus.NOT_IMPLEMENTED));
    }

    @Test
    void imageCbzMarkdownAndSvgConversionsWorkWithinMemoryBounds() throws IOException {
        var validator = new UploadValidator();
        var loader = new PdfDocumentLoader(validator);
        var pageParser = new PageSelectionParser();
        var zipService = new ZipOutputService();
        var fontService = new FontService(new PdfProperties(tempDir, List.of()));
        var imgDocService = new PdfImageAndDocumentConvertService(
                loader, validator, pageParser, zipService, fontService);

        byte[] pngBytes = createSamplePng(40, 30, Color.RED);
        var pngUpload = new MockMultipartFile("fileInput", "sample.png", "image/png", pngBytes);

        byte[] imgPdf = imgDocService.imagesToPdf(List.of(pngUpload), "maintainAspectRatio", "grayscale", false);
        try (PDDocument doc = Loader.loadPDF(imgPdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
        }

        byte[] projectBytes = Files.readAllBytes(PROJECT_PDF);
        var projectUpload = new MockMultipartFile("fileInput", "arch.pdf", "application/pdf", projectBytes);

        var singleImgResult = imgDocService.pdfToImages(projectUpload, "png", "color", 72, true, "1-2", "single");
        assertThat(ImageIO.read(new ByteArrayInputStream(singleImgResult.bytes()))).isNotNull();

        assertThatThrownBy(() -> imgDocService.pdfToImages(projectUpload, "png", "color", 600, true, "all", "single"))
                .isInstanceOf(PdfException.class)
                .satisfies(ex -> assertThat(((PdfException) ex).getCode()).isEqualTo("image_too_large"));

        assertThatThrownBy(() -> imgDocService.pdfToImages(projectUpload, "webp", "color", 72, true, "1", "multiple"))
                .isInstanceOf(PdfException.class)
                .satisfies(ex -> assertThat(((PdfException) ex).getStatus()).isEqualTo(HttpStatus.NOT_IMPLEMENTED));

        byte[] cbzBytes = imgDocService.pdfToCbz(
                new MockMultipartFile("fileInput", "one.pdf", "application/pdf", imgPdf), 72);
        byte[] cbzBackToPdf = imgDocService.cbzToPdf(
                new MockMultipartFile("fileInput", "comic.cbz", "application/zip", cbzBytes), true);
        try (PDDocument doc = Loader.loadPDF(cbzBackToPdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
        }

        var mdUpload = new MockMultipartFile("fileInput", "notes.md", "text/markdown",
                "# Heading\n\nParagraph with **bold** text.\n\n- Item 1\n".getBytes(StandardCharsets.UTF_8));
        try (PDDocument doc = Loader.loadPDF(imgDocService.markdownToPdf(mdUpload))) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
        }

        var svgUpload = new MockMultipartFile("fileInput", "icon.svg", "image/svg+xml",
                "<svg viewBox=\"0 0 100 100\"><rect x=\"10\" y=\"10\" width=\"80\" height=\"80\" fill=\"#00ff00\"/></svg>"
                        .getBytes(StandardCharsets.UTF_8));
        var svgResult = imgDocService.svgToPdf(List.of(svgUpload), true);
        try (PDDocument doc = Loader.loadPDF(svgResult.bytes())) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
        }

        var complexSvgUpload = new MockMultipartFile("fileInput", "curves.svg", "image/svg+xml",
                ("<svg viewBox=\"0 0 200 200\">"
                        + "<rect x=\"10\" y=\"10\" width=\"60\" height=\"30\" rx=\"8\" ry=\"8\" fill=\"rgba(255, 0, 0, 0.5)\"/>"
                        + "<path d=\"M10 80 Q 52.5 10, 95 80 T 180 80\" stroke=\"rgb( 10, 120, 240 )\" fill=\"none\"/>"
                        + "<path d=\"M10 120 C 30 100, 60 100, 80 120 S 130 140, 150 120 a20 20 0 0140 0\" fill=\"rgb(20%, 60%, 80%)\"/>"
                        + "</svg>").getBytes(StandardCharsets.UTF_8));
        var complexSvgResult = imgDocService.svgToPdf(List.of(complexSvgUpload), true);
        try (PDDocument doc = Loader.loadPDF(complexSvgResult.bytes())) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
        }
    }

    @Test
    void formattingPreservationOptimizationsWorkAcrossConverters() throws IOException {
        assertThat(OfficeConversionService.resolveExportFilter("xlsx"))
                .contains("pdf:calc_pdf_Export")
                .contains("SinglePageSheets")
                .contains("EmbedStandardFonts");
        assertThat(OfficeConversionService.resolveExportFilter("docx"))
                .contains("pdf:writer_pdf_Export")
                .contains("EmbedStandardFonts")
                .doesNotContain("SinglePageSheets");

        var validator = new UploadValidator();
        var loader = new PdfDocumentLoader(validator);
        var textService = new PdfTextAndTableConvertService(loader, new PageSelectionParser());

        byte[] mixedPdf = createTextAndImagePdf("2026-12-19 v1.2 Invoice", "12345");
        var upload = new MockMultipartFile("fileInput", "mixed.pdf", "application/pdf", mixedPdf);

        String csv = new String(textService.pdfToCsv(upload, "1"), StandardCharsets.UTF_8);
        assertThat(csv).startsWith("\uFEFF");

        String rtf = new String(textService.pdfToTextOrRtf(upload, "rtf"), StandardCharsets.US_ASCII);
        assertThat(rtf).contains("\\colortbl").contains("Invoice").contains("12345");

        String md = new String(textService.pdfToMarkdown(upload), StandardCharsets.UTF_8);
        assertThat(md).contains("2026-12-19").contains("v1.2").doesNotContain("2026\\-12\\-19");

        Map<String, byte[]> xlsxEntries = unzip(textService.pdfToSpreadsheet(upload, "1"));
        String sheetXml = new String(xlsxEntries.get("xl/worksheets/sheet1.xml"), StandardCharsets.UTF_8);
        assertThat(sheetXml).contains("t=\"n\"><v>12345</v>");
        int runCount = sheetXml.split("<r>", -1).length - 1;
        assertThat(runCount).isEqualTo(1);

        Map<String, byte[]> docxEntries = unzip(textService.pdfToWord(upload, "docx"));
        String docXml = new String(docxEntries.get("word/document.xml"), StandardCharsets.UTF_8);
        assertThat(docXml).contains("<a:blip r:embed=\"rIdPage1\"/>");
        assertThat(docXml).contains("w:eastAsia=\"Arial\"");
        assertThat(docXml).contains("Invoice").contains("12345");

        byte[] vectorStyledPdf = createVectorAndStyledTextPdf();
        var vectorUpload = new MockMultipartFile("fileInput", "styled.pdf", "application/pdf", vectorStyledPdf);

        String styledMd = new String(textService.pdfToMarkdown(vectorUpload), StandardCharsets.UTF_8);
        assertThat(styledMd).contains("**Hello** world");

        Map<String, byte[]> vectorDocx = unzip(textService.pdfToWord(vectorUpload, "docx"));
        String vectorDocXml = new String(vectorDocx.get("word/document.xml"), StandardCharsets.UTF_8);
        assertThat(vectorDocXml).contains("<a:blip r:embed=\"rIdPage1\"/>");
        assertThat(vectorDocXml).contains("w:val=\"CC3300\"");

        String styledRtf = new String(textService.pdfToTextOrRtf(vectorUpload, "rtf"), StandardCharsets.US_ASCII);
        assertThat(styledRtf).contains("\\red204\\green51\\blue0");
    }

    private static byte[] createVectorAndStyledTextPdf() throws IOException {
        try (var doc = new PDDocument()) {
            var page = new org.apache.pdfbox.pdmodel.PDPage(org.apache.pdfbox.pdmodel.common.PDRectangle.A4);
            doc.addPage(page);
            var bold = new org.apache.pdfbox.pdmodel.font.PDType1Font(
                    org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName.HELVETICA_BOLD);
            var regular = new org.apache.pdfbox.pdmodel.font.PDType1Font(
                    org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName.HELVETICA);
            try (var cs = new org.apache.pdfbox.pdmodel.PDPageContentStream(doc, page)) {
                
                cs.setNonStrokingColor(new Color(0xEE, 0xEE, 0xEE));
                cs.addRect(36, 700, 300, 30);
                cs.fill();
                
                cs.setNonStrokingColor(new Color(0xCC, 0x33, 0x00));
                cs.beginText();
                cs.setFont(bold, 12);
                cs.newLineAtOffset(40, 710);
                cs.showText("Hello");
                cs.endText();
                cs.setNonStrokingColor(Color.BLACK);
                cs.beginText();
                cs.setFont(regular, 12);
                cs.newLineAtOffset(76, 710);
                cs.showText("world");
                cs.endText();
            }
            var out = new ByteArrayOutputStream();
            doc.save(out);
            return out.toByteArray();
        }
    }

    private static byte[] createTextAndImagePdf(String textCol1, String textCol2) throws IOException {
        try (var doc = new PDDocument()) {
            var page = new org.apache.pdfbox.pdmodel.PDPage(org.apache.pdfbox.pdmodel.common.PDRectangle.A4);
            doc.addPage(page);
            var img = org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory.createFromImage(
                    doc, createSamplePngImage(20, 20, Color.BLUE));
            var font = new org.apache.pdfbox.pdmodel.font.PDType1Font(
                    org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName.HELVETICA);
            try (var cs = new org.apache.pdfbox.pdmodel.PDPageContentStream(doc, page)) {
                cs.drawImage(img, 40, 700, 20, 20);
                cs.beginText();
                cs.setFont(font, 12);
                cs.newLineAtOffset(40, 650);
                cs.showText(textCol1);
                cs.endText();
                cs.beginText();
                cs.setFont(font, 12);
                cs.newLineAtOffset(260, 650);
                cs.showText(textCol2);
                cs.endText();
            }
            var out = new ByteArrayOutputStream();
            doc.save(out);
            return out.toByteArray();
        }
    }

    private static BufferedImage createSamplePngImage(int w, int h, Color color) {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                img.setRGB(x, y, color.getRGB());
            }
        }
        return img;
    }

    @Test
    void libreOfficeArgsProfileAndCloudOfficeToggleGuardWorkWithoutSoffice() {
        var props = new LibreOfficeProperties("soffice", 2, Duration.ofSeconds(90), Duration.ofSeconds(30));
        var profileFactory = new LibreOfficeProfileFactory();
        var profile = profileFactory.createIsolatedProfileUri(tempDir);
        assertThat(profile.uri()).startsWith("file:/");
        assertThat(Files.isDirectory(profile.directory())).isTrue();

        var runner = new LibreOfficeProcessRunner(props, new Semaphore(2, true), profileFactory);
        List<String> args = runner.buildArguments(
                profile.uri(), "pdf:writer_pdf_Export", tempDir.resolve("out"), tempDir.resolve("in.docx"));
        assertThat(args).contains("--headless", "--convert-to", "pdf:writer_pdf_Export", "-env:UserInstallation=" + profile.uri());

        var officeService = new OfficeConversionService(
                new UploadValidator(),
                new TempWorkspaceService(new PdfProperties(tempDir, List.of())),
                runner);
        var docx = new MockMultipartFile("fileInput", "doc.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document", new byte[]{1, 2, 3});
        assertThatThrownBy(() -> officeService.convertOfficeToPdf(docx, true))
                .isInstanceOf(PdfException.class)
                .satisfies(ex -> assertThat(((PdfException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    private static byte[] createSamplePng(int w, int h, Color color) throws IOException {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                img.setRGB(x, y, color.getRGB());
            }
        }
        var out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }

    private static Map<String, byte[]> unzip(byte[] zipBytes) throws IOException {
        Map<String, byte[]> map = new LinkedHashMap<>();
        try (var zis = new ZipInputStream(new ByteArrayInputStream(zipBytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                map.put(entry.getName(), zis.readAllBytes());
            }
        }
        return map;
    }
}
