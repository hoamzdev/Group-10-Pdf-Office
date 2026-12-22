package com.hoamzdev.pdf_tools.pdf.service;

import java.awt.Font;
import java.awt.font.FontRenderContext;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import javax.imageio.ImageIO;

import com.hoamzdev.pdf_tools.common.exception.PdfException;
import com.hoamzdev.pdf_tools.pdf.support.PageSelectionParser;
import com.hoamzdev.pdf_tools.pdf.support.PdfDocumentLoader;
import org.apache.pdfbox.contentstream.operator.color.SetNonStrokingColor;
import org.apache.pdfbox.contentstream.operator.color.SetNonStrokingColorN;
import org.apache.pdfbox.contentstream.operator.color.SetNonStrokingColorSpace;
import org.apache.pdfbox.contentstream.operator.color.SetNonStrokingDeviceCMYKColor;
import org.apache.pdfbox.contentstream.operator.color.SetNonStrokingDeviceGrayColor;
import org.apache.pdfbox.contentstream.operator.color.SetNonStrokingDeviceRGBColor;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.rendering.PageDrawer;
import org.apache.pdfbox.rendering.PageDrawerParameters;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;
import org.apache.pdfbox.util.Matrix;
import org.apache.pdfbox.util.Vector;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class PdfTextAndTableConvertService {
    private static final Pattern PLAIN_NUMBER = Pattern.compile("-?(?:0|[1-9]\\d*)(?:\\.\\d+)?");
    private static final FontRenderContext DOCX_FONT_RENDER_CONTEXT =
            new FontRenderContext(new AffineTransform(), true, true);
    private static final java.util.Set<String> STANDARD_DOCX_FONTS = java.util.Set.of(
            "arial", "calibri", "cambria", "times new roman", "georgia", "courier new",
            "verdana", "tahoma", "trebuchet ms", "segoe ui", "consolas",
            "liberation sans", "liberation serif", "liberation mono",
            "dejavu sans", "dejavu serif", "dejavu sans mono", "noto sans", "noto serif");

    private final PdfDocumentLoader loader;
    private final PageSelectionParser pageParser;

    public PdfTextAndTableConvertService(PdfDocumentLoader loader, PageSelectionParser pageParser) {
        this.loader = loader;
        this.pageParser = pageParser;
    }

    public byte[] pdfToTextOrRtf(MultipartFile file, String outputFormat) {
        String fmt = (outputFormat == null || outputFormat.isBlank())
                ? "txt"
                : outputFormat.trim().toLowerCase(Locale.ROOT);
        if (!"txt".equals(fmt) && !"rtf".equals(fmt)) {
            throw PdfException.badRequest("invalid_output_format", "outputFormat must be txt or rtf.");
        }
        try (PDDocument doc = loader.open(file)) {
            if ("rtf".equals(fmt)) return toStyledRtfBytes(doc);
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            String text = stripper.getText(doc);
            return text.getBytes(StandardCharsets.UTF_8);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("pdf_text_failed", "Failed to extract text from PDF.", ex);
        }
    }

    public byte[] pdfToCsv(MultipartFile file, String pageNumbers) {
        try (PDDocument doc = loader.open(file)) {
            List<Integer> pages = pageParser.parseSelection(pageNumbers, doc.getNumberOfPages());
            StringBuilder csv = new StringBuilder();
            for (int i = 0; i < pages.size(); i++) {
                List<List<String>> rows = extractTableRows(doc, pages.get(i));
                for (List<String> row : rows) {
                    for (int c = 0; c < row.size(); c++) {
                        if (c > 0) {
                            csv.append(',');
                        }
                        csv.append(escapeCsv(row.get(c)));
                    }
                    csv.append('\n');
                }
            }
            if (csv.isEmpty()) {
                csv.append('\n');
            }
            
            return ("\uFEFF" + csv).getBytes(StandardCharsets.UTF_8);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("pdf_csv_failed", "Failed to extract table CSV from PDF.", ex);
        }
    }

    public byte[] pdfToSpreadsheet(MultipartFile file, String pageNumbers) {
        try (PDDocument doc = loader.open(file)) {
            List<Integer> pages = pageParser.parseSelection(pageNumbers, doc.getNumberOfPages());
            List<ExtractedTable> sheets = new ArrayList<>(pages.size());
            for (int pageNum : pages) {
                sheets.add(extractTable(doc, pageNum));
            }
            return buildXlsxArchive(sheets);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("pdf_xlsx_failed", "Failed to convert PDF tables to XLSX.", ex);
        }
    }

    public byte[] pdfToMarkdown(MultipartFile file) {
        try (PDDocument doc = loader.open(file)) {
            StringBuilder md = new StringBuilder();
            for (int p = 1; p <= doc.getNumberOfPages(); p++) {
                if (p > 1) md.append("\n---\n\n");
                for (var row : groupGlyphsByRow(collectGlyphs(doc, p))) {
                    if (row.isEmpty()) continue;
                    double size = row.stream().mapToDouble(GlyphCluster::fontSize).average().orElse(11);
                    long boldCount = row.stream().filter(GlyphCluster::bold).count();
                    boolean mostlyBold = boldCount > row.size() / 2;
                    if (size >= 18) md.append("# ");
                    else if (size >= 14) md.append("## ");
                    else if (size >= 12.5 && mostlyBold) md.append("### ");
                    GlyphCluster previous = null;
                    GlyphCluster style = null;
                    StringBuilder run = new StringBuilder();
                    for (var glyph : row) {
                        float gap = previous != null ? glyph.x() - previous.x() - previous.width() : 0f;
                        boolean isColumnGap = previous != null && gap > Math.max(18f, glyph.fontSize() * 2.2f);
                        boolean needsSpace = previous != null && !isColumnGap
                                && gap > Math.max(1.8f, glyph.fontSize() * 0.22f)
                                && !previous.text().endsWith(" ") && !glyph.text().startsWith(" ");
                        if (style != null && (isColumnGap || style.bold() != glyph.bold() || style.italic() != glyph.italic())) {
                            appendMarkdownRun(md, style, run.toString());
                            run.setLength(0);
                            if (isColumnGap) {
                                md.append(" | ");
                            } else if (needsSpace) {
                                md.append(' ');
                            }
                        } else if (needsSpace) {
                            run.append(' ');
                        }
                        run.append(glyph.text());
                        previous = style = glyph;
                    }
                    if (style != null) appendMarkdownRun(md, style, run.toString());
                    md.append("\n\n");
                }
            }
            if (md.isEmpty()) {
                md.append("\n");
            }
            return md.toString().getBytes(StandardCharsets.UTF_8);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("pdf_markdown_failed", "Failed to convert PDF to Markdown.", ex);
        }
    }

    private static void appendMarkdownRun(StringBuilder md, GlyphCluster style, String text) {
        String marker = style.bold() && style.italic() ? "***" : style.bold() ? "**" : style.italic() ? "*" : "";
        int start = 0;
        int end = text.length();
        while (start < end && Character.isWhitespace(text.charAt(start))) start++;
        while (end > start && Character.isWhitespace(text.charAt(end - 1))) end--;
        md.append(text, 0, start);
        if (start < end) {
            md.append(marker);
            String value = text.substring(start, end);
            for (int i = 0; i < value.length(); i++) {
                char c = value.charAt(i);
                if ("\\`*_[]<>".indexOf(c) >= 0) md.append('\\');
                md.append(c);
            }
            md.append(marker);
        }
        md.append(text, end, text.length());
    }

    public byte[] pdfToXml(MultipartFile file) {
        try (PDDocument doc = loader.open(file)) {
            List<ExtractedPage> pages = extractStructuredPages(doc);
            StringBuilder xml = new StringBuilder();
            xml.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<document pages=\"")
               .append(pages.size()).append("\">\n");
            for (ExtractedPage page : pages) {
                xml.append("  <page number=\"").append(page.pageNumber())
                   .append("\" width=\"").append(page.width())
                   .append("\" height=\"").append(page.height()).append("\">\n");
                for (TextLine line : page.lines()) {
                    String escaped = escapeXml(line.text().trim());
                    if (escaped.isEmpty()) {
                        continue;
                    }
                    xml.append("    <line y=\"").append(String.format(Locale.ROOT, "%.2f", line.y()))
                       .append("\" fontSize=\"").append(String.format(Locale.ROOT, "%.2f", line.avgFontSize()))
                       .append("\" bold=\"").append(line.bold())
                       .append("\" italic=\"").append(line.italic()).append("\">")
                       .append(escaped).append("</line>\n");
                }
                xml.append("  </page>\n");
            }
            xml.append("</document>\n");
            return xml.toString().getBytes(StandardCharsets.UTF_8);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("pdf_xml_failed", "Failed to convert PDF to XML.", ex);
        }
    }

    public byte[] pdfToWord(MultipartFile file, String outputFormat) {
        String fmt = (outputFormat == null || outputFormat.isBlank())
                ? "docx"
                : outputFormat.trim().toLowerCase(Locale.ROOT);
        if (!"docx".equals(fmt)) {
            throw PdfException.notImplemented("unsupported_word_format",
                    "Only DOCX export is supported without an external Office converter (got '" + fmt + "').");
        }
        try (PDDocument doc = loader.open(file)) {
            return buildDocxArchive(doc);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("pdf_docx_failed", "Failed to convert PDF to DOCX.", ex);
        }
    }

    public byte[] pdfToPresentation(MultipartFile file, String outputFormat) {
        String fmt = (outputFormat == null || outputFormat.isBlank())
                ? "pptx"
                : outputFormat.trim().toLowerCase(Locale.ROOT);
        if (!"pptx".equals(fmt)) {
            throw PdfException.notImplemented("unsupported_presentation_format",
                    "Only PPTX export is supported without an external Office converter (got '" + fmt + "').");
        }
        try (PDDocument doc = loader.open(file)) {
            return buildPptxArchive(doc);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("pdf_pptx_failed", "Failed to convert PDF to PPTX.", ex);
        }
    }

    public List<ExtractedPage> extractStructuredPages(PDDocument doc) throws IOException {
        List<ExtractedPage> pages = new ArrayList<>(doc.getNumberOfPages());
        for (int p = 1; p <= doc.getNumberOfPages(); p++) {
            PDPage pdPage = doc.getPage(p - 1);
            PDRectangle box = PdfPageService.effectiveRotatedBox(pdPage);
            List<GlyphCluster> glyphs = collectGlyphs(doc, p);
            List<TextLine> lines = clusterLines(glyphs);
            pages.add(new ExtractedPage(p, box.getWidth(), box.getHeight(), lines));
        }
        return pages;
    }

    private List<List<String>> extractTableRows(PDDocument doc, int pageNumber) throws IOException {
        return extractTable(doc, pageNumber).rows().stream()
                .map(row -> row.stream().map(PdfTextAndTableConvertService::joinWords).toList()).toList();
    }

    private ExtractedTable extractTable(PDDocument doc, int pageNumber) throws IOException {
        List<List<GlyphCluster>> rawRows = groupGlyphsByRow(collectGlyphs(doc, pageNumber));
        List<Float> anchors = detectColumnAnchors(rawRows);
        List<List<List<GlyphCluster>>> rows = new ArrayList<>();
        for (List<GlyphCluster> row : rawRows) {
            List<List<GlyphCluster>> cells = new ArrayList<>();
            for (int i = 0; i < anchors.size(); i++) cells.add(new ArrayList<>());
            
            for (List<GlyphCluster> segment : splitWordColumns(List.of(row))) {
                cells.get(findClosestColumn(segment.get(0).x(), anchors)).addAll(segment);
            }
            rows.add(cells);
        }
        return new ExtractedTable(pageNumber, anchors, rows);
    }

    private List<GlyphCluster> collectGlyphs(PDDocument doc, int pageNumber) throws IOException {
        List<GlyphCluster> list = new ArrayList<>();
        PDFTextStripper stripper = new PDFTextStripper() {
            {
                addOperator(new SetNonStrokingColorSpace(this));
                addOperator(new SetNonStrokingColor(this));
                addOperator(new SetNonStrokingColorN(this));
                addOperator(new SetNonStrokingDeviceCMYKColor(this));
                addOperator(new SetNonStrokingDeviceRGBColor(this));
                addOperator(new SetNonStrokingDeviceGrayColor(this));
            }

            @Override
            protected void processTextPosition(TextPosition tp) {
                super.processTextPosition(tp);
                String u = tp.getUnicode();
                if (u == null || u.isEmpty()) {
                    return;
                }
                String rawName = tp.getFont() != null && tp.getFont().getName() != null
                        ? tp.getFont().getName().replaceFirst("^[A-Z]{6}\\+", "") : "Arial";
                String lower = rawName.toLowerCase(Locale.ROOT);
                boolean bold = lower.contains("bold") || lower.contains("black") || lower.contains("heavy") || lower.contains("semibold");
                boolean italic = lower.contains("italic") || lower.contains("oblique");
                String family = normalizeFontFamily(rawName);
                int rgb = 0x000000;
                try {
                    if (getGraphicsState() != null && getGraphicsState().getNonStrokingColor() != null) {
                        rgb = getGraphicsState().getNonStrokingColor().toRGB() & 0xFFFFFF;
                    }
                } catch (IOException | RuntimeException ignored) {
                    
                }
                list.add(new GlyphCluster(
                        u, tp.getXDirAdj(), tp.getYDirAdj(), tp.getWidthDirAdj(),
                        tp.getFontSizeInPt() > 0 ? tp.getFontSizeInPt() : 10f, bold, italic, family, rgb));
            }
        };
        stripper.setSortByPosition(true);
        stripper.setStartPage(pageNumber);
        stripper.setEndPage(pageNumber);
        stripper.getText(doc);
        return list;
    }

    private static String normalizeFontFamily(String rawName) {
        if (rawName == null || rawName.isBlank()) {
            return "Arial";
        }
        String base = rawName.replaceFirst("^[A-Z]{6}\\+", "");
        int comma = base.indexOf(',');
        if (comma > 0) base = base.substring(0, comma);
        int dash = base.indexOf('-');
        if (dash > 0) base = base.substring(0, dash);
        base = base.replaceAll("(?i)(PSMT|MT|Regular|BoldItalic|BoldOblique|Bold|Italic|Oblique|Light|Medium|SemiBold)$", "").trim();
        if (base.isEmpty()) {
            return "Arial";
        }
        String lower = base.toLowerCase(Locale.ROOT);
        if (lower.equals("helvetica") || lower.equals("arial")) return "Arial";
        if (lower.equals("timesnewroman") || lower.equals("times")) return "Times New Roman";
        if (lower.equals("couriernew") || lower.equals("courier")) return "Courier New";
        return base;
    }

    private static List<List<GlyphCluster>> groupGlyphsByRow(List<GlyphCluster> glyphs) {
        List<GlyphCluster> sorted = new ArrayList<>(glyphs);
        sorted.sort(Comparator.comparingDouble(GlyphCluster::y).thenComparingDouble(GlyphCluster::x));
        List<List<GlyphCluster>> rows = new ArrayList<>();
        for (GlyphCluster g : sorted) {
            if (rows.isEmpty()) {
                rows.add(new ArrayList<>(List.of(g)));
                continue;
            }
            List<GlyphCluster> lastRow = rows.get(rows.size() - 1);
            float avgY = lastRow.get(0).y();
            if (Math.abs(g.y() - avgY) <= Math.max(3.0f, lastRow.get(0).fontSize() * 0.45f)) {
                lastRow.add(g);
            } else {
                rows.add(new ArrayList<>(List.of(g)));
            }
        }
        for (List<GlyphCluster> row : rows) {
            row.sort(Comparator.comparingDouble(GlyphCluster::x));
        }
        return rows;
    }

    private static List<TextLine> clusterLines(List<GlyphCluster> glyphs) {
        List<List<GlyphCluster>> rows = groupGlyphsByRow(glyphs);
        List<TextLine> lines = new ArrayList<>(rows.size());
        for (List<GlyphCluster> row : rows) {
            String text = joinWords(row);
            float avgSize = 0f;
            int boldCount = 0;
            int italicCount = 0;
            for (GlyphCluster g : row) {
                avgSize += g.fontSize();
                if (g.bold()) {
                    boldCount++;
                }
                if (g.italic()) {
                    italicCount++;
                }
            }
            avgSize /= Math.max(1, row.size());
            lines.add(new TextLine(
                    text,
                    row.get(0).y(),
                    avgSize,
                    boldCount > row.size() / 2,
                    italicCount > row.size() / 2));
        }
        return lines;
    }

    private static List<Float> detectColumnAnchors(List<List<GlyphCluster>> rows) {
        List<Float> segmentStarts = new ArrayList<>();
        for (List<GlyphCluster> row : rows) {
            GlyphCluster prev = null;
            for (GlyphCluster g : row) {
                if (g.text().isBlank()) {
                    continue;
                }
                if (prev == null || (g.x() - (prev.x() + prev.width())) > Math.max(12f, g.fontSize() * 1.5f)) {
                    segmentStarts.add(g.x());
                }
                prev = g;
            }
        }
        if (segmentStarts.isEmpty()) {
            return List.of(0f);
        }
        segmentStarts.sort(Float::compare);
        List<Float> anchors = new ArrayList<>();
        for (float x : segmentStarts) {
            if (anchors.isEmpty() || (x - anchors.get(anchors.size() - 1)) > 16f) {
                anchors.add(x);
            }
        }
        return anchors;
    }

    private static int findClosestColumn(float x, List<Float> anchors) {
        int idx = 0;
        for (int i = 1; i < anchors.size(); i++) {
            if (x >= anchors.get(i) - 6f) {
                idx = i;
            }
        }
        return idx;
    }

    private static String joinWords(List<GlyphCluster> glyphs) {
        if (glyphs.isEmpty()) {
            return "";
        }
        glyphs.sort(Comparator.comparingDouble(GlyphCluster::x));
        StringBuilder sb = new StringBuilder();
        GlyphCluster prev = null;
        for (GlyphCluster g : glyphs) {
            if (prev != null) {
                float gap = g.x() - (prev.x() + prev.width());
                if (gap > Math.max(1.8f, g.fontSize() * 0.22f) && (sb.isEmpty() || sb.charAt(sb.length() - 1) != ' ') && !g.text().equals(" ")) {
                    sb.append(' ');
                }
            }
            sb.append(g.text());
            prev = g;
        }
        return sb.toString().trim();
    }

    private byte[] toStyledRtfBytes(PDDocument document) throws IOException {
        List<List<List<GlyphCluster>>> pages = new ArrayList<>();
        Map<String, Integer> fonts = new LinkedHashMap<>();
        Map<Integer, Integer> colors = new LinkedHashMap<>();
        colors.put(0x000000, 1);
        for (int p = 1; p <= document.getNumberOfPages(); p++) {
            var rows = groupGlyphsByRow(collectGlyphs(document, p));
            pages.add(rows);
            for (var row : rows) for (var glyph : row) {
                fonts.computeIfAbsent(glyph.fontFamily(), key -> fonts.size());
                colors.computeIfAbsent(glyph.rgb(), key -> colors.size() + 1);
            }
        }
        StringBuilder rtf = new StringBuilder("{\\rtf1\\ansi\\uc1{\\fonttbl");
        fonts.forEach((font, index) -> rtf.append("{\\f").append(index).append(' ')
                .append(escapeRtf(font.replace(';', ' '))).append(";}"));
        rtf.append("}{\\colortbl;");
        colors.forEach((rgb, index) -> rtf.append("\\red").append((rgb >> 16) & 0xFF)
                .append("\\green").append((rgb >> 8) & 0xFF)
                .append("\\blue").append(rgb & 0xFF).append(';'));
        rtf.append('}');
        for (int p = 0; p < pages.size(); p++) {
            PDRectangle box = PdfPageService.effectiveRotatedBox(document.getPage(p));
            if (p > 0) rtf.append("\\sect");
            rtf.append("\\sectd\\sbkpage\\pgwsxn").append(Math.round(box.getWidth() * 20))
                    .append("\\pghsxn").append(Math.round(box.getHeight() * 20))
                    .append("\\marglsxn0\\margrsxn0\\margtsxn0\\margbsxn0 ");
            float previousY = 0;
            for (var row : pages.get(p)) {
                if (row.isEmpty()) continue;
                GlyphCluster first = row.get(0);
                rtf.append("\\pard\\li").append(Math.round(first.x() * 20))
                        .append("\\sb").append(Math.round(Math.max(0, first.y() - previousY - first.fontSize()) * 20)).append(' ');
                GlyphCluster previous = null;
                GlyphCluster style = null;
                StringBuilder run = new StringBuilder();
                for (var glyph : row) {
                    float gap = previous != null ? glyph.x() - previous.x() - previous.width() : 0f;
                    boolean isColumnGap = previous != null && gap > Math.max(18f, glyph.fontSize() * 2.2f);
                    if (style != null && (isColumnGap || !sameStyle(style, glyph))) {
                        appendRtfRun(rtf, fonts.get(style.fontFamily()), colors.get(style.rgb()), style, run.toString());
                        run.setLength(0);
                        if (isColumnGap) {
                            rtf.append("\\tab ");
                        }
                    }
                    if (!isColumnGap && previous != null && gap > Math.max(1.8f, glyph.fontSize() * 0.22f)
                            && !previous.text().endsWith(" ") && !glyph.text().startsWith(" ")) {
                        run.append(' ');
                    }
                    run.append(glyph.text());
                    previous = style = glyph;
                }
                if (style != null) {
                    appendRtfRun(rtf, fonts.get(style.fontFamily()), colors.get(style.rgb()), style, run.toString());
                }
                rtf.append("\\par\n");
                previousY = first.y();
            }
        }
        return rtf.append('}').toString().getBytes(StandardCharsets.US_ASCII);
    }

    private static void appendRtfRun(StringBuilder rtf, int fontIdx, int colorIdx, GlyphCluster style, String text) {
        if (text.isEmpty()) return;
        rtf.append("{\\f").append(fontIdx).append("\\cf").append(colorIdx).append("\\fs")
                .append(Math.max(2, Math.round(style.fontSize() * 2)))
                .append(style.bold() ? "\\b" : "\\b0")
                .append(style.italic() ? "\\i " : "\\i0 ")
                .append(escapeRtf(text)).append('}');
    }

    private static boolean sameStyle(GlyphCluster a, GlyphCluster b) {
        return a.fontFamily().equals(b.fontFamily())
                && Math.abs(a.fontSize() - b.fontSize()) <= 0.1f
                && a.bold() == b.bold()
                && a.italic() == b.italic()
                && a.rgb() == b.rgb();
    }

    private static String escapeRtf(String text) {
        StringBuilder result = new StringBuilder();
        for (int i = 0; i < text.length();) {
            int cp = text.codePointAt(i);
            i += Character.charCount(cp);
            if (cp == '\\' || cp == '{' || cp == '}') result.append('\\').append((char) cp);
            else if (cp == '\t') result.append("\\tab ");
            else if (cp == '\n') result.append("\\line ");
            else if (cp >= 32 && cp < 127) result.append((char) cp);
            else if (cp <= 0xFFFF) result.append("\\u").append((short) cp).append('?');
            else {
                for (char surrogate : Character.toChars(cp)) {
                    result.append("\\u").append((short) surrogate).append('?');
                }
            }
        }
        return result.toString();
    }

    private static byte[] buildXlsxArchive(List<ExtractedTable> sheets) throws IOException {
        try (var baos = new ByteArrayOutputStream(); var zos = new ZipOutputStream(baos)) {
            StringBuilder ct = new StringBuilder();
            ct.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>")
              .append("<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">")
              .append("<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>")
              .append("<Default Extension=\"xml\" ContentType=\"application/xml\"/>")
              .append("<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>")
              .append("<Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>");
            for (int i = 1; i <= sheets.size(); i++) {
                ct.append("<Override PartName=\"/xl/worksheets/sheet").append(i)
                  .append(".xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>");
            }
            ct.append("</Types>");
            writeZipText(zos, "[Content_Types].xml", ct.toString());

            writeZipText(zos, "_rels/.rels",
                    "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
                    + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                    + "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/>"
                    + "</Relationships>");

            StringBuilder wb = new StringBuilder();
            wb.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>")
              .append("<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" ")
              .append("xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets>");
            StringBuilder wbRels = new StringBuilder();
            wbRels.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>")
                  .append("<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">");
            Map<String, Integer> sheetNameCounts = new LinkedHashMap<>();
            for (int i = 1; i <= sheets.size(); i++) {
                String baseSheetName = "Page " + sheets.get(i - 1).pageNumber();
                int count = sheetNameCounts.merge(baseSheetName, 1, Integer::sum);
                String sheetName = count == 1 ? baseSheetName : baseSheetName + " (" + count + ")";
                wb.append("<sheet name=\"").append(escapeXml(sheetName)).append("\" sheetId=\"").append(i)
                  .append("\" r:id=\"rId").append(i).append("\"/>");
                wbRels.append("<Relationship Id=\"rId").append(i)
                      .append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet")
                      .append(i).append(".xml\"/>");
            }
            wbRels.append("<Relationship Id=\"rId").append(sheets.size() + 1)
                  .append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>")
                  .append("</Relationships>");
            wb.append("</sheets></workbook>");
            writeZipText(zos, "xl/workbook.xml", wb.toString());
            writeZipText(zos, "xl/_rels/workbook.xml.rels", wbRels.toString());
            writeZipText(zos, "xl/styles.xml",
                    "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
                    + "<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">"
                    + "<fonts count=\"1\"><font><sz val=\"11\"/><name val=\"Calibri\"/></font></fonts>"
                    + "<fills count=\"2\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill></fills>"
                    + "<borders count=\"1\"><border/></borders>"
                    + "<cellStyleXfs count=\"1\"><xf/></cellStyleXfs>"
                    + "<cellXfs count=\"1\"><xf xfId=\"0\" applyAlignment=\"1\"><alignment vertical=\"top\" wrapText=\"1\"/></xf></cellXfs></styleSheet>");

            for (int i = 0; i < sheets.size(); i++) {
                StringBuilder ws = new StringBuilder();
                ws.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>")
                  .append("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><cols>");
                ExtractedTable table = sheets.get(i);
                for (int c = 0; c < table.anchors().size(); c++) {
                    final int column = c;
                    double points = c + 1 < table.anchors().size()
                            ? table.anchors().get(c + 1) - table.anchors().get(c)
                            : table.rows().stream().mapToDouble(row -> row.get(column).stream()
                                    .mapToDouble(g -> g.x() + g.width() - table.anchors().get(column)).max().orElse(40)).max().orElse(40);
                    ws.append("<col min=\"").append(c + 1).append("\" max=\"").append(c + 1)
                            .append("\" width=\"").append(Math.min(255, Math.max(4, (points + 8) / 5.25)))
                            .append("\" customWidth=\"1\"/>");
                }
                ws.append("</cols><sheetData>");
                for (int r = 0; r < table.rows().size(); r++) {
                    var row = table.rows().get(r);
                    double height = row.stream().flatMap(List::stream).mapToDouble(GlyphCluster::fontSize).max().orElse(11) * 1.4;
                    ws.append("<row r=\"").append(r + 1).append("\" ht=\"").append(height).append("\" customHeight=\"1\">");
                    for (int c = 0; c < row.size(); c++) {
                        List<GlyphCluster> cellGlyphs = row.get(c);
                        String ref = colName(c) + (r + 1);
                        if (cellGlyphs.isEmpty()) {
                            ws.append("<c r=\"").append(ref).append("\" t=\"inlineStr\"><is><t/></is></c>");
                            continue;
                        }
                        String plain = joinWords(new ArrayList<>(cellGlyphs));
                        if (PLAIN_NUMBER.matcher(plain).matches() && plain.length() <= 15) {
                            ws.append("<c r=\"").append(ref).append("\" t=\"n\"><v>").append(plain).append("</v></c>");
                            continue;
                        }
                        ws.append("<c r=\"").append(ref).append("\" t=\"inlineStr\"><is>");
                        GlyphCluster previous = null;
                        GlyphCluster style = null;
                        StringBuilder run = new StringBuilder();
                        for (var glyph : cellGlyphs) {
                            if (style != null && !sameStyle(style, glyph)) {
                                appendXlsxRun(ws, style, run.toString());
                                run.setLength(0);
                            }
                            if (previous != null && glyph.x() - previous.x() - previous.width()
                                    > Math.max(1.8f, glyph.fontSize() * 0.22f)
                                    && !previous.text().endsWith(" ") && !glyph.text().startsWith(" ")) {
                                run.append(' ');
                            }
                            run.append(glyph.text());
                            previous = style = glyph;
                        }
                        if (style != null) {
                            appendXlsxRun(ws, style, run.toString());
                        }
                        ws.append("</is></c>");
                    }
                    ws.append("</row>");
                }
                ws.append("</sheetData></worksheet>");
                writeZipText(zos, "xl/worksheets/sheet" + (i + 1) + ".xml", ws.toString());
            }
            zos.finish();
            return baos.toByteArray();
        }
    }

    private static void appendXlsxRun(StringBuilder ws, GlyphCluster style, String text) {
        if (text.isEmpty()) return;
        ws.append("<r><rPr><rFont val=\"").append(escapeXml(style.fontFamily()))
                .append("\"/><sz val=\"").append(String.format(Locale.ROOT, "%.1f", style.fontSize())).append("\"/>");
        if (style.rgb() != 0x000000) {
            ws.append("<color rgb=\"FF").append(String.format(Locale.ROOT, "%06X", style.rgb())).append("\"/>");
        }
        if (style.bold()) ws.append("<b/>");
        if (style.italic()) ws.append("<i/>");
        ws.append("</rPr><t xml:space=\"preserve\">").append(escapeXml(text)).append("</t></r>");
    }

    private byte[] buildDocxArchive(PDDocument document) throws IOException {
        try (var baos = new ByteArrayOutputStream(); var zos = new ZipOutputStream(baos)) {
            writeZipText(zos, "[Content_Types].xml", """
                    <?xml version="1.0" encoding="UTF-8"?>
                    <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
                    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
                    <Default Extension="png" ContentType="image/png"/>
                    <Default Extension="xml" ContentType="application/xml"/>
                    <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
                    <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
                    </Types>""");
            writeZipText(zos, "_rels/.rels", """
                    <?xml version="1.0" encoding="UTF-8"?>
                    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
                    </Relationships>""");
            writeZipText(zos, "word/styles.xml", """
                    <?xml version="1.0" encoding="UTF-8"?>
                    <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                    <w:docDefaults>
                    <w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault>
                    <w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault>
                    </w:docDefaults>
                    </w:styles>""");
            StringBuilder xml = new StringBuilder("""
                    <?xml version="1.0" encoding="UTF-8"?>
                    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
                    xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                    xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
                    xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                    xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>""");
            StringBuilder rels = new StringBuilder(
                    "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                    + "<Relationship Id=\"rIdStyles\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>");
            PDFRenderer fullRenderer = new PDFRenderer(document);
            PDFRenderer backgroundRenderer = createBackgroundOnlyRenderer(document);
            for (int p = 0; p < document.getNumberOfPages(); p++) {
                PDRectangle box = PdfPageService.effectiveRotatedBox(document.getPage(p));
                List<List<GlyphCluster>> rawRows = groupGlyphsByRow(collectGlyphs(document, p + 1));
                boolean hasText = !rawRows.isEmpty();
                BufferedImage bg = hasText
                        ? backgroundRenderer.renderImageWithDPI(p, 150f)
                        : fullRenderer.renderImageWithDPI(p, 150f);
                boolean embedBg = !hasText || hasNonWhitePixels(bg);
                if (embedBg) {
                    int pageNum = p + 1;
                    String relId = "rIdPage" + pageNum;
                    String imageName = "page" + pageNum + ".png";
                    zos.putNextEntry(new ZipEntry("word/media/" + imageName));
                    ImageIO.write(bg, "png", zos);
                    zos.closeEntry();
                    rels.append("<Relationship Id=\"").append(relId)
                            .append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/image\" Target=\"media/")
                            .append(imageName).append("\"/>");
                    long cx = Math.max(1L, Math.round(box.getWidth() * 12700.0));
                    long cy = Math.max(1L, Math.round(box.getHeight() * 12700.0));
                    xml.append("<w:p><w:pPr><w:spacing w:before=\"0\" w:after=\"0\" w:line=\"20\" w:lineRule=\"exact\"/></w:pPr>")
                            .append("<w:r><w:drawing><wp:anchor distT=\"0\" distB=\"0\" distL=\"0\" distR=\"0\" simplePos=\"0\" relativeHeight=\"0\" behindDoc=\"1\" locked=\"0\" layoutInCell=\"1\" allowOverlap=\"1\">")
                            .append("<wp:simplePos x=\"0\" y=\"0\"/>")
                            .append("<wp:positionH relativeFrom=\"page\"><wp:posOffset>0</wp:posOffset></wp:positionH>")
                            .append("<wp:positionV relativeFrom=\"page\"><wp:posOffset>0</wp:posOffset></wp:positionV>")
                            .append("<wp:extent cx=\"").append(cx).append("\" cy=\"").append(cy).append("\"/>")
                            .append("<wp:effectExtent l=\"0\" t=\"0\" r=\"0\" b=\"0\"/>")
                            .append("<wp:wrapNone/>")
                            .append("<wp:docPr id=\"").append(pageNum).append("\" name=\"page").append(pageNum).append("\"/>")
                            .append("<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect=\"1\"/></wp:cNvGraphicFramePr>")
                            .append("<a:graphic><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\">")
                            .append("<pic:pic><pic:nvPicPr><pic:cNvPr id=\"").append(pageNum).append("\" name=\"").append(imageName).append("\"/><pic:cNvPicPr/></pic:nvPicPr>")
                            .append("<pic:blipFill><a:blip r:embed=\"").append(relId).append("\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>")
                            .append("<pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"").append(cx).append("\" cy=\"").append(cy).append("\"/></a:xfrm>")
                            .append("<a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></pic:spPr>")
                            .append("</pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>");
                }
                bg.flush();
                for (List<GlyphCluster> rawRow : rawRows) {
                    List<List<GlyphCluster>> segments = splitWordColumns(List.of(rawRow));
                    for (int s = 0; s < segments.size(); s++) {
                        List<GlyphCluster> row = segments.get(s);
                        GlyphCluster first = row.get(0);
                        float right = (float) row.stream().mapToDouble(g -> g.x() + g.width()).max().orElse(first.x());
                        float pdfWidthPt = Math.max(1f, right - first.x());
                        float maxRightPt = (s + 1 < segments.size())
                                ? Math.max(right, segments.get(s + 1).get(0).x() - 4f)
                                : box.getWidth();
                        float availableWidthPt = Math.max(pdfWidthPt, maxRightPt - first.x());
                        float frameWidthPt = Math.min(
                                box.getWidth() - first.x(),
                                Math.max(pdfWidthPt + Math.max(12f, first.fontSize() * 1.2f), availableWidthPt));

                        List<WordRun> runs = buildWordRuns(row);
                        int widthScalePct = computeDocxWidthScalePct(runs, pdfWidthPt, frameWidthPt);

                        xml.append("<w:p><w:pPr><w:framePr w:wrap=\"none\" w:hAnchor=\"page\" w:vAnchor=\"page\" w:x=\"")
                                .append(Math.round(first.x() * 20)).append("\" w:y=\"")
                                .append(Math.round(Math.max(0, first.y() - first.fontSize()) * 20))
                                .append("\" w:w=\"").append(Math.max(20, Math.round(frameWidthPt * 20)))
                                .append("\"/><w:spacing w:before=\"0\" w:after=\"0\"/></w:pPr>");
                        for (WordRun wordRun : runs) {
                            appendWordRun(xml, wordRun.style(), wordRun.text(), widthScalePct);
                        }
                        xml.append("</w:p>");
                    }
                }
                String section = "<w:sectPr><w:type w:val=\"nextPage\"/><w:pgSz w:w=\""
                        + Math.round(box.getWidth() * 20) + "\" w:h=\"" + Math.round(box.getHeight() * 20)
                        + "\"/><w:pgMar w:top=\"0\" w:right=\"0\" w:bottom=\"0\" w:left=\"0\" w:header=\"0\" w:footer=\"0\"/></w:sectPr>";
                if (p + 1 < document.getNumberOfPages()) {
                    xml.append("<w:p><w:pPr>").append(section).append("</w:pPr></w:p>");
                } else {
                    xml.append(section);
                }
            }
            xml.append("</w:body></w:document>");
            writeZipText(zos, "word/document.xml", xml.toString());
            writeZipText(zos, "word/_rels/document.xml.rels", rels.append("</Relationships>").toString());
            zos.finish();
            return baos.toByteArray();
        }
    }

    private static boolean hasNonWhitePixels(BufferedImage image) {
        int w = image.getWidth();
        int h = image.getHeight();
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                if ((image.getRGB(x, y) & 0xFFFFFF) != 0xFFFFFF) {
                    return true;
                }
            }
        }
        return false;
    }

    private static PDFRenderer createBackgroundOnlyRenderer(PDDocument document) {
        return new PDFRenderer(document) {
            @Override
            protected PageDrawer createPageDrawer(PageDrawerParameters parameters) throws IOException {
                return new PageDrawer(parameters) {
                    @Override
                    protected void showGlyph(
                            Matrix textRenderingMatrix,
                            PDFont font,
                            int code,
                            Vector displacement) {
                        
                    }
                };
            }
        };
    }

    private static List<List<GlyphCluster>> splitWordColumns(List<List<GlyphCluster>> rows) {
        List<List<GlyphCluster>> segments = new ArrayList<>();
        for (List<GlyphCluster> row : rows) {
            List<GlyphCluster> segment = new ArrayList<>();
            GlyphCluster previous = null;
            for (GlyphCluster glyph : row) {
                if (previous != null && glyph.x() - previous.x() - previous.width()
                        > Math.max(12f, glyph.fontSize() * 1.5f)) {
                    segments.add(segment);
                    segment = new ArrayList<>();
                }
                segment.add(glyph);
                previous = glyph;
            }
            if (!segment.isEmpty()) segments.add(segment);
        }
        return segments;
    }

    private static List<WordRun> buildWordRuns(List<GlyphCluster> row) {
        List<WordRun> runs = new ArrayList<>();
        GlyphCluster previous = null;
        GlyphCluster style = null;
        StringBuilder run = new StringBuilder();
        for (GlyphCluster glyph : row) {
            if (style != null && !sameStyle(style, glyph)) {
                runs.add(new WordRun(style, run.toString()));
                run.setLength(0);
            }
            if (previous != null && glyph.x() - previous.x() - previous.width()
                    > Math.max(1.8f, glyph.fontSize() * 0.22f)
                    && !previous.text().endsWith(" ") && !glyph.text().startsWith(" ")) {
                run.append(' ');
            }
            run.append(glyph.text());
            style = glyph;
            previous = glyph;
        }
        if (style != null) {
            runs.add(new WordRun(style, run.toString()));
        }
        return runs;
    }

    private static String mapDocxFontFamily(String family) {
        if (family == null || family.isBlank()) {
            return "Arial";
        }
        String lower = family.trim().toLowerCase(Locale.ROOT);
        if (STANDARD_DOCX_FONTS.contains(lower)) {
            return family.trim();
        }
        if (lower.contains("mono") || lower.contains("courier") || lower.contains("code")
                || lower.contains("consolas") || lower.contains("menlo") || lower.contains("inconsolata")) {
            return "Courier New";
        }
        if (lower.contains("serif") && !lower.contains("sans")) {
            return "Times New Roman";
        }
        if (lower.contains("times") || lower.contains("garamond") || lower.contains("palatino")
                || lower.contains("georgia") || lower.contains("cambria") || lower.contains("baskerville")) {
            return "Times New Roman";
        }
        return "Arial";
    }

    private static String resolveMeasurementFontFamily(String docxFamily) {
        Font probe = new Font(docxFamily, Font.PLAIN, 12);
        if (probe.getFamily().equalsIgnoreCase(docxFamily)) {
            return docxFamily;
        }
        String lower = docxFamily.toLowerCase(Locale.ROOT);
        if (lower.equals("times new roman")) return "Liberation Serif";
        if (lower.equals("courier new")) return "Liberation Mono";
        return "Liberation Sans";
    }

    private static int computeDocxWidthScalePct(List<WordRun> runs, float pdfWidthPt, float frameWidthPt) {
        double measuredWidthPt = 0.0;
        for (WordRun run : runs) {
            GlyphCluster style = run.style();
            String family = resolveMeasurementFontFamily(mapDocxFontFamily(style.fontFamily()));
            int awtStyle = Font.PLAIN;
            if (style.bold()) awtStyle |= Font.BOLD;
            if (style.italic()) awtStyle |= Font.ITALIC;
            Font font = new Font(family, awtStyle, 100).deriveFont(Math.max(1f, style.fontSize()));
            measuredWidthPt += font.getStringBounds(run.text(), DOCX_FONT_RENDER_CONTEXT).getWidth();
        }
        if (measuredWidthPt <= 0.1) {
            return 100;
        }
        double targetWidthPt = Math.min(frameWidthPt * 0.96, pdfWidthPt * 1.03);
        if (measuredWidthPt <= targetWidthPt) {
            return 100;
        }
        int pct = (int) Math.floor((targetWidthPt / measuredWidthPt) * 100.0);
        return Math.max(65, Math.min(100, pct));
    }

    private static void appendWordRun(StringBuilder xml, GlyphCluster style, String text, int widthScalePct) {
        String family = escapeXml(mapDocxFontFamily(style.fontFamily()));
        xml.append("<w:r><w:rPr><w:rFonts w:ascii=\"").append(family)
                .append("\" w:hAnsi=\"").append(family)
                .append("\" w:eastAsia=\"").append(family)
                .append("\" w:cs=\"").append(family).append("\"/>");
        if (style.bold()) xml.append("<w:b/>");
        if (style.italic()) xml.append("<w:i/>");
        if (style.rgb() != 0x000000) {
            xml.append("<w:color w:val=\"").append(String.format(Locale.ROOT, "%06X", style.rgb())).append("\"/>");
        }
        if (widthScalePct < 100) {
            xml.append("<w:w w:val=\"").append(widthScalePct).append("\"/>");
        }
        int halfPoints = Math.max(2, Math.round(style.fontSize() * 2));
        xml.append("<w:sz w:val=\"").append(halfPoints)
                .append("\"/><w:szCs w:val=\"").append(halfPoints)
                .append("\"/></w:rPr><w:t xml:space=\"preserve\">")
                .append(escapeXml(text)).append("</w:t></w:r>");
    }

    private static byte[] buildPptxArchive(PDDocument document) throws IOException {
        int slideCount = document.getNumberOfPages();
        PDRectangle firstPage = PdfPageService.effectiveRotatedBox(document.getPage(0));
        long slideWidth = 9144000;
        long slideHeight = Math.max(1, Math.round(slideWidth * (double) firstPage.getHeight() / firstPage.getWidth()));
        
        if (slideHeight > 51206400L) {
            slideWidth = Math.max(1, Math.round(slideWidth * (51206400.0 / slideHeight)));
            slideHeight = 51206400L;
        }
        PDFRenderer renderer = new PDFRenderer(document);
        try (var baos = new ByteArrayOutputStream(); var zos = new ZipOutputStream(baos)) {
            StringBuilder ct = new StringBuilder();
            ct.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>")
              .append("<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">")
              .append("<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>")
              .append("<Default Extension=\"xml\" ContentType=\"application/xml\"/>")
              .append("<Default Extension=\"png\" ContentType=\"image/png\"/>")
              .append("<Override PartName=\"/ppt/presentation.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml\"/>");
            for (int i = 1; i <= slideCount; i++) {
                ct.append("<Override PartName=\"/ppt/slides/slide").append(i)
                  .append(".xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.slide+xml\"/>");
            }
            ct.append("</Types>");
            writeZipText(zos, "[Content_Types].xml", ct.toString());
            writeZipText(zos, "_rels/.rels",
                    "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
                    + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                    + "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"ppt/presentation.xml\"/>"
                    + "</Relationships>");

            StringBuilder pres = new StringBuilder();
            pres.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>")
                .append("<p:presentation xmlns:p=\"http://schemas.openxmlformats.org/presentationml/2006/main\" ")
                .append("xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><p:sldIdLst>");
            StringBuilder presRels = new StringBuilder();
            presRels.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>")
                    .append("<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">");

            for (int i = 1; i <= slideCount; i++) {
                pres.append("<p:sldId id=\"").append(255 + i).append("\" r:id=\"rId").append(i).append("\"/>");
                presRels.append("<Relationship Id=\"rId").append(i)
                        .append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide\" Target=\"slides/slide")
                        .append(i).append(".xml\"/>");
            }
            pres.append("</p:sldIdLst><p:sldSz cx=\"").append(slideWidth)
                    .append("\" cy=\"").append(slideHeight).append("\"/></p:presentation>");
            presRels.append("</Relationships>");
            writeZipText(zos, "ppt/presentation.xml", pres.toString());
            writeZipText(zos, "ppt/_rels/presentation.xml.rels", presRels.toString());

            for (int i = 1; i <= slideCount; i++) {
                zos.putNextEntry(new ZipEntry("ppt/media/image" + i + ".png"));
                BufferedImage image = renderer.renderImageWithDPI(i - 1, 200f);
                ImageIO.write(image, "png", zos);
                zos.closeEntry();

                writeZipText(zos, "ppt/slides/_rels/slide" + i + ".xml.rels",
                        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
                        + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                        + "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/image\" Target=\"../media/image"
                        + i + ".png\"/></Relationships>");

                double scale = Math.min((double) slideWidth / image.getWidth(), (double) slideHeight / image.getHeight());
                long width = Math.round(image.getWidth() * scale);
                long height = Math.round(image.getHeight() * scale);
                long x = (slideWidth - width) / 2;
                long y = (slideHeight - height) / 2;
                image.flush();
                writeZipText(zos, "ppt/slides/slide" + i + ".xml",
                        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
                        + "<p:sld xmlns:p=\"http://schemas.openxmlformats.org/presentationml/2006/main\" "
                        + "xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\" "
                        + "xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">"
                        + "<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id=\"1\" name=\"\"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>"
                        + "<p:grpSpPr/><p:pic><p:nvPicPr><p:cNvPr id=\"2\" name=\"Slide" + i + "\"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>"
                        + "<p:blipFill><a:blip r:embed=\"rId1\"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>"
                        + "<p:spPr><a:xfrm><a:off x=\"" + x + "\" y=\"" + y + "\"/><a:ext cx=\"" + width + "\" cy=\"" + height + "\"/></a:xfrm>"
                        + "<a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree></p:cSld></p:sld>");
            }
            zos.finish();
            return baos.toByteArray();
        }
    }

    private static void writeZipText(ZipOutputStream zos, String name, String content) throws IOException {
        zos.putNextEntry(new ZipEntry(name));
        zos.write(content.getBytes(StandardCharsets.UTF_8));
        zos.closeEntry();
    }

    private static String colName(int index) {
        StringBuilder sb = new StringBuilder();
        int n = index;
        while (n >= 0) {
            sb.insert(0, (char) ('A' + (n % 26)));
            n = (n / 26) - 1;
        }
        return sb.toString();
    }

    private static String escapeCsv(String value) {
        if (value.contains(",") || value.contains("\"") || value.contains("\n") || value.contains("\r")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }

    public static String escapeXml(String s) {
        StringBuilder sb = new StringBuilder(s.length());
        for (int i = 0; i < s.length();) {
            int c = s.codePointAt(i);
            i += Character.charCount(c);
            switch (c) {
                case '&' -> sb.append("&amp;");
                case '<' -> sb.append("&lt;");
                case '>' -> sb.append("&gt;");
                case '"' -> sb.append("&quot;");
                case '\'' -> sb.append("&apos;");
                default -> {
                    if (c == 0x9 || c == 0xA || c == 0xD || (c >= 0x20 && c <= 0xD7FF) || (c >= 0xE000 && c <= 0xFFFD) || (c >= 0x10000 && c <= 0x10FFFF)) {
                        sb.appendCodePoint(c);
                    }
                }
            }
        }
        return sb.toString();
    }

    private record WordRun(GlyphCluster style, String text) {}

    private record ExtractedTable(int pageNumber, List<Float> anchors, List<List<List<GlyphCluster>>> rows) {}

    private record GlyphCluster(String text, float x, float y, float width, float fontSize, boolean bold, boolean italic, String fontFamily, int rgb) {}

    public record TextLine(String text, float y, float avgFontSize, boolean bold, boolean italic) {}

    public record ExtractedPage(int pageNumber, float width, float height, List<TextLine> lines) {}
}
