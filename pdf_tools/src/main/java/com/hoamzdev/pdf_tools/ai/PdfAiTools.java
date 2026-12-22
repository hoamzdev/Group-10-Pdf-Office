package com.hoamzdev.pdf_tools.ai;

import java.io.IOException;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeSet;

import com.hoamzdev.pdf_tools.common.exception.PdfException;
import com.hoamzdev.pdf_tools.pdf.service.PdfSplitService;
import com.hoamzdev.pdf_tools.pdf.support.PdfDocumentLoader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.web.multipart.MultipartFile;

public final class PdfAiTools {
    public record Artifact(String filename, String mediaType, String base64) {}
    public record PageText(int page, String text, boolean truncated) {}
    private final PDDocument document;
    private final MultipartFile file;
    private final PdfDocumentLoader loader;
    private final PdfSplitService splitter;
    private final Map<Integer, String> pages = new LinkedHashMap<>();
    private final TreeSet<Integer> referencedPages = new TreeSet<>();
    private Artifact artifact;
    private String splitSummary;
    private int calls;
    private int returnedCharacters;

    public PdfAiTools(PDDocument document, MultipartFile file, PdfDocumentLoader loader, PdfSplitService splitter) {
        this.document = document; this.file = file; this.loader = loader; this.splitter = splitter;
    }

    public Map<String, Object> getDocumentInfo() {
        budget();
        return Map.of("pageCount", document.getNumberOfPages(), "textPreview", page(1).substring(0, Math.min(300, page(1).length())),
                "note", "Empty text may indicate a scanned PDF requiring OCR. Page numbers start at 1.");
    }

    public List<PageText> readPages(int from, int to) {
        budget();
        if (from < 1 || to < from || to > document.getNumberOfPages() || to - from > 4) {
            throw PdfException.badRequest("invalid_ai_pages", "Read between 1 and 5 valid pages at a time.");
        }
        List<PageText> result = new ArrayList<>();
        for (int p = from; p <= to; p++) {
            String text = page(p);
            String clipped = text.substring(0, Math.min(text.length(), 12000));
            returnedCharacters += clipped.length();
            if (returnedCharacters > 300000) throw PdfException.badRequest("ai_context_limit", "Document reading limit reached. Ask about a smaller section.");
            referencedPages.add(p);
            result.add(new PageText(p, clipped, text.length() > clipped.length()));
        }
        return result;
    }

    public List<PageText> searchDocument(String query) {
        budget();
        if (query == null || query.trim().length() < 2 || query.length() > 120) {
            throw PdfException.badRequest("invalid_ai_search", "Enter a search term of 2 to 120 characters.");
        }
        String needle = normalize(query.trim());
        List<PageText> result = new ArrayList<>();
        for (int p = 1; p <= document.getNumberOfPages() && result.size() < 8; p++) {
            String text = page(p);
            int index = normalize(text).indexOf(needle);
            if (index < 0) continue;
            int start = Math.max(0, index - 180);
            int end = Math.min(text.length(), index + needle.length() + 550);
            result.add(new PageText(p, text.substring(Math.min(start, text.length()), end), true));
            referencedPages.add(p);
        }
        return result;
    }

    public String splitPdfAfterPage(int page) {
        budget();
        if (page < 1 || page >= document.getNumberOfPages()) {
            throw PdfException.badRequest("invalid_split_page", "The split page must be before the last page.");
        }
        if (artifact != null) return splitSummary;
        loader.checkPermissions(document, true, true);
        var permission = document.getCurrentAccessPermission();
        if (!permission.isOwnerPermission() && !permission.canAssembleDocument()) {
            throw PdfException.permissionDenied("This PDF does not permit extracting pages.");
        }
        byte[] zip = splitter.splitByPageBoundaries(file, Integer.toString(page));
        if (zip.length > 30 * 1024 * 1024) throw PdfException.badRequest("ai_output_too_large", "The result is too large. Use the Split PDF tool directly.");
        artifact = new Artifact("split-after-page-" + page + ".zip", "application/zip", java.util.Base64.getEncoder().encodeToString(zip));
        splitSummary = "Đã tách PDF sau trang " + page + " thành hai file: trang 1–" + page + " và trang " + (page + 1)
                + "–" + document.getNumberOfPages() + ". Xem trước các file kết quả rồi tải về nếu phù hợp. File gốc được giữ nguyên.";
        return splitSummary;
    }

    public Artifact artifact() { return artifact; }
    public String splitSummary() { return splitSummary; }
    public List<Integer> referencedPages() { return List.copyOf(referencedPages); }

    private void budget() {
        if (++calls > 24) throw PdfException.badRequest("ai_tool_limit", "Too many tool calls. Ask a more specific question.");
    }

    private String page(int page) {
        return pages.computeIfAbsent(page, p -> {
            try {
                PDFTextStripper stripper = new PDFTextStripper();
                stripper.setStartPage(p); stripper.setEndPage(p); stripper.setSortByPosition(true);
                return stripper.getText(document);
            } catch (IOException ex) { throw PdfException.badRequest("ai_pdf_read_failed", "Could not extract PDF text."); }
        });
    }

    private static String normalize(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).replace('đ', 'd');
    }
}
