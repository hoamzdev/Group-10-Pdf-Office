package com.hoamzdev.pdf_tools.pdf.service;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import javax.imageio.ImageIO;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;

import com.hoamzdev.pdf_tools.common.exception.PdfException;
import com.hoamzdev.pdf_tools.pdf.support.PageSelectionParser;
import com.hoamzdev.pdf_tools.pdf.support.PdfDocumentLoader;
import com.hoamzdev.pdf_tools.pdf.support.PdfResponseFactory;
import com.hoamzdev.pdf_tools.pdf.support.UploadValidator;
import com.hoamzdev.pdf_tools.pdf.support.ZipOutputService;
import com.hoamzdev.pdf_tools.pdf.support.ZipOutputService.ZipEntryData;
import com.hoamzdev.pdf_tools.system.service.FontService;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.JPEGFactory;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.pdmodel.graphics.state.PDExtendedGraphicsState;
import org.apache.pdfbox.util.Matrix;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

@Service
public class PdfImageAndDocumentConvertService {
    private static final Set<String> IMAGE_EXTS = Set.of("png", "jpg", "jpeg", "gif", "bmp", "tif", "tiff");
    private static final Pattern NUMBER_PATTERN = Pattern.compile("[-+]?(?:\\d*\\.\\d+|\\d+)(?:[eE][-+]?\\d+)?");
    private static final int MAX_ZIP_ENTRIES = 2000;
    private static final long MAX_ZIP_ENTRY_BYTES = 50L * 1024 * 1024;
    private static final long MAX_ZIP_TOTAL_BYTES = 200L * 1024 * 1024;
    private static final long MAX_SINGLE_IMAGE_PIXELS = 100_000_000L;
    private static final int MAX_SINGLE_IMAGE_HEIGHT = 65_500;

    private final PdfDocumentLoader loader;
    private final UploadValidator validator;
    private final PageSelectionParser pageParser;
    private final ZipOutputService zipService;
    private final FontService fontService;

    public PdfImageAndDocumentConvertService(
            PdfDocumentLoader loader,
            UploadValidator validator,
            PageSelectionParser pageParser,
            ZipOutputService zipService,
            FontService fontService) {
        this.loader = loader;
        this.validator = validator;
        this.pageParser = pageParser;
        this.zipService = zipService;
        this.fontService = fontService;
    }

    public byte[] imagesToPdf(
            List<MultipartFile> files,
            String fitOption,
            String colorType,
            Boolean autoRotate) {
        validator.validateImages(files);
        String fit = (fitOption == null || fitOption.isBlank()) ? "maintainAspectRatio" : fitOption.trim();
        String color = normalizeColorType(colorType);
        boolean rotate = Boolean.TRUE.equals(autoRotate);

        try (PDDocument doc = new PDDocument()) {
            for (MultipartFile file : files) {
                BufferedImage img = validator.validateImage(file);
                appendImagePage(doc, img, file.getBytes(), file.getOriginalFilename(), fit, color, rotate, false);
            }
            return loader.saveToBytes(doc);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("images_to_pdf_failed", "Failed to convert images to PDF.", ex);
        }
    }

    public PdfToImagesResult pdfToImages(
            MultipartFile file,
            String imageFormat,
            String colorType,
            Integer dpi,
            Boolean includeAnnotations,
            String pageNumbers,
            String singleOrMultiple) {
        String rawFmt = (imageFormat == null || imageFormat.isBlank())
                ? "png"
                : imageFormat.trim().toLowerCase(Locale.ROOT);
        if ("webp".equals(rawFmt)) {
            throw PdfException.notImplemented("unsupported_image_format",
                    "WebP output is not supported in this runtime; use png, jpeg, gif, tiff, or bmp.");
        }
        String format = "jpg".equals(rawFmt) ? "jpeg" : rawFmt;
        if (!Set.of("png", "jpeg", "gif", "tiff", "tif", "bmp").contains(format)) {
            throw PdfException.badRequest("unsupported_image_format", "Unsupported imageFormat: " + imageFormat);
        }
        if ("tif".equals(format)) {
            format = "tiff";
        }
        String fileExt = "jpg".equals(rawFmt) ? "jpg" : format;
        String color = normalizeColorType(colorType);
        int renderDpi = dpi == null ? 150 : Math.max(36, Math.min(600, dpi));
        boolean multiple = !"single".equalsIgnoreCase(singleOrMultiple);
        String base = PdfResponseFactory.baseName(file.getOriginalFilename(), "document");

        ImageType imageType = switch (color) {
            case "greyscale" -> ImageType.GRAY;
            case "blackwhite" -> ImageType.BINARY;
            default -> ImageType.RGB;
        };

        try (PDDocument doc = loader.open(file)) {
            List<Integer> pages = pageParser.parseSelection(pageNumbers, doc.getNumberOfPages());
            PDFRenderer renderer = new PDFRenderer(doc);
            if (Boolean.FALSE.equals(includeAnnotations)) {
                
                for (int p : pages) {
                    doc.getPage(p - 1).setAnnotations(List.of());
                }
            }

            if (!multiple) {
                BufferedImage stitched = renderStitchedSingleImage(doc, renderer, pages, renderDpi, imageType);
                byte[] imgBytes = PdfContentService.encodeImage(stitched, format);
                return new PdfToImagesResult(imgBytes, mediaTypeForImage(format), base + "." + fileExt);
            }

            List<ZipEntryData> entries = new ArrayList<>(pages.size());
            for (int p : pages) {
                BufferedImage img = renderer.renderImageWithDPI(p - 1, renderDpi, imageType);
                byte[] imgBytes = PdfContentService.encodeImage(img, format);
                entries.add(new ZipEntryData(base + "_page_" + p + "." + fileExt, imgBytes));
            }
            return new PdfToImagesResult(zipService.zipImages(entries), PdfResponseFactory.APPLICATION_ZIP,
                    base + "_images.zip");
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("pdf_to_images_failed", "Failed to render PDF to images.", ex);
        }
    }

    public byte[] cbzToPdf(MultipartFile file, Boolean optimizeForEbook) {
        validator.validateZip(file, "fileInput");
        boolean optimize = Boolean.TRUE.equals(optimizeForEbook);
        List<NamedBytes> images = new ArrayList<>();
        try (var zis = new ZipInputStream(file.getInputStream())) {
            int entryCount = 0;
            long totalUncompressed = 0L;
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if (++entryCount > MAX_ZIP_ENTRIES) {
                    throw new PdfException(HttpStatus.PAYLOAD_TOO_LARGE, "zip_limit_exceeded",
                            "CBZ archive exceeds the maximum entry count (" + MAX_ZIP_ENTRIES + ").");
                }
                if (entry.isDirectory()) {
                    continue;
                }
                String name = entry.getName().replace('\\', '/');
                if (name.contains("..")) {
                    continue;
                }
                String ext = UploadValidator.extensionOf(name);
                if (IMAGE_EXTS.contains(ext)) {
                    byte[] data = readZipEntryBounded(zis, MAX_ZIP_TOTAL_BYTES - totalUncompressed);
                    totalUncompressed += data.length;
                    images.add(new NamedBytes(name, data));
                }
            }
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.badRequest("invalid_cbz", "Could not read CBZ archive.");
        }
        if (images.isEmpty()) {
            throw PdfException.badRequest("empty_cbz", "No supported images found in CBZ archive.");
        }
        images.sort((a, b) -> comparePageNames(a.name(), b.name()));

        try (PDDocument doc = new PDDocument()) {
            for (NamedBytes item : images) {
                BufferedImage img = ImageIO.read(new ByteArrayInputStream(item.bytes()));
                if (img == null) {
                    continue;
                }
                appendImagePage(doc, img, item.bytes(), item.name(), "fitDocumentToImage", "color", false, optimize);
            }
            if (doc.getNumberOfPages() == 0) {
                throw PdfException.badRequest("invalid_cbz_images", "CBZ contained no decodable images.");
            }
            return loader.saveToBytes(doc);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("cbz_to_pdf_failed", "Failed to convert CBZ to PDF.", ex);
        }
    }

    public byte[] pdfToCbz(MultipartFile file, Integer dpi) {
        int renderDpi = dpi == null ? 150 : Math.max(36, Math.min(400, dpi));
        String base = PdfResponseFactory.baseName(file.getOriginalFilename(), "comic");
        try (PDDocument doc = loader.open(file)) {
            PDFRenderer renderer = new PDFRenderer(doc);
            List<ZipEntryData> entries = new ArrayList<>(doc.getNumberOfPages());
            for (int i = 0; i < doc.getNumberOfPages(); i++) {
                BufferedImage img = renderer.renderImageWithDPI(i, renderDpi, ImageType.RGB);
                byte[] jpg = PdfContentService.encodeImage(img, "jpeg");
                entries.add(new ZipEntryData(String.format("%s_%04d.jpg", base, i + 1), jpg));
            }
            return zipService.zipImages(entries);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("pdf_to_cbz_failed", "Failed to convert PDF to CBZ.", ex);
        }
    }

    public byte[] markdownToPdf(MultipartFile file) {
        validator.validateNonEmpty(file, "fileInput");
        try {
            String markdown = new String(file.getBytes(), StandardCharsets.UTF_8);
            List<StyledBlock> blocks = parseMarkdownBlocks(markdown);
            return renderStyledBlocksToPdf(blocks);
        } catch (PdfException ex) {
            throw ex;
        } catch (IOException ex) {
            throw PdfException.internal("markdown_to_pdf_failed", "Failed to convert Markdown to PDF.", ex);
        }
    }

    public SvgConversionResult svgToPdf(List<MultipartFile> files, Boolean combineIntoSinglePdf) {
        if (files == null || files.isEmpty()) {
            throw PdfException.badRequest("missing_files", "At least one SVG file is required.");
        }
        validator.validateBatchSize(files);
        boolean combine = Boolean.TRUE.equals(combineIntoSinglePdf) || files.size() == 1;

        try {
            if (combine) {
                try (PDDocument doc = new PDDocument()) {
                    for (MultipartFile svgFile : files) {
                        validator.validateNonEmpty(svgFile, "fileInput");
                        renderSvgIntoDocument(doc, svgFile.getInputStream());
                    }
                    return new SvgConversionResult(loader.saveToBytes(doc), MediaType.APPLICATION_PDF,
                            PdfResponseFactory.outputFilename(files.get(0), "", ".pdf"));
                }
            }
            List<ZipEntryData> entries = new ArrayList<>(files.size());
            for (int i = 0; i < files.size(); i++) {
                MultipartFile svgFile = files.get(i);
                validator.validateNonEmpty(svgFile, "fileInput");
                try (PDDocument doc = new PDDocument()) {
                    renderSvgIntoDocument(doc, svgFile.getInputStream());
                    String name = PdfResponseFactory.baseName(svgFile.getOriginalFilename(), "svg_" + (i + 1)) + ".pdf";
                    entries.add(new ZipEntryData(name, loader.saveToBytes(doc)));
                }
            }
            return new SvgConversionResult(zipService.zipPdfs(entries), PdfResponseFactory.APPLICATION_ZIP, "svgs.zip");
        } catch (PdfException ex) {
            throw ex;
        } catch (Exception ex) {
            throw PdfException.badRequest("invalid_svg", "Failed to parse or render SVG: " + ex.getMessage());
        }
    }

    private void appendImagePage(
            PDDocument doc,
            BufferedImage sourceImg,
            byte[] rawBytes,
            String sourceName,
            String fitOption,
            String colorType,
            boolean autoRotate,
            boolean optimizeForEbook) throws IOException {
        boolean passThroughJpeg = !optimizeForEbook && "color".equals(colorType) && isJpegBytes(rawBytes);
        BufferedImage img = passThroughJpeg ? sourceImg : convertImageColor(sourceImg, colorType);
        if (optimizeForEbook && img.getWidth() > 1600) {
            int newH = Math.max(1, (int) Math.round(img.getHeight() * (1600.0 / img.getWidth())));
            BufferedImage scaled = new BufferedImage(1600, newH,
                    img.getType() == BufferedImage.TYPE_BYTE_GRAY ? BufferedImage.TYPE_BYTE_GRAY : BufferedImage.TYPE_INT_RGB);
            Graphics2D g = scaled.createGraphics();
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.drawImage(img, 0, 0, 1600, newH, null);
            g.dispose();
            img = scaled;
        }
        float imgW = img.getWidth();
        float imgH = img.getHeight();
        PDRectangle pageSize;
        if ("fitDocumentToImage".equalsIgnoreCase(fitOption)) {
            pageSize = new PDRectangle(imgW, imgH);
        } else {
            pageSize = PDRectangle.A4;
            if (autoRotate && imgW > imgH && pageSize.getWidth() < pageSize.getHeight()) {
                pageSize = new PDRectangle(pageSize.getHeight(), pageSize.getWidth());
            }
        }
        PDPage page = new PDPage(pageSize);
        doc.addPage(page);

        PDImageXObject pdImage;
        if (passThroughJpeg) {
            pdImage = PDImageXObject.createFromByteArray(doc, rawBytes, sourceName);
        } else if (optimizeForEbook) {
            pdImage = JPEGFactory.createFromImage(doc, toRgb(img), 0.80f);
        } else {
            pdImage = LosslessFactory.createFromImage(doc, img);
        }

        float drawX = 0f;
        float drawY = 0f;
        float drawW = pageSize.getWidth();
        float drawH = pageSize.getHeight();

        if (!"fillPage".equalsIgnoreCase(fitOption) && !"fitDocumentToImage".equalsIgnoreCase(fitOption)) {
            float scale = Math.min(pageSize.getWidth() / imgW, pageSize.getHeight() / imgH);
            drawW = imgW * scale;
            drawH = imgH * scale;
            drawX = (pageSize.getWidth() - drawW) / 2f;
            drawY = (pageSize.getHeight() - drawH) / 2f;
        }
        try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
            cs.drawImage(pdImage, drawX, drawY, drawW, drawH);
        }
    }

    private byte[] renderStyledBlocksToPdf(List<StyledBlock> blocks) throws IOException {
        try (PDDocument doc = new PDDocument()) {
            PDFont regular = loadFontOrDefault(doc, false);
            PDFont bold = loadFontOrDefault(doc, true);
            Optional<Path> monoPath = fontService.findSystemFont("LiberationMono-Regular.ttf", "DejaVuSansMono.ttf", "consola.ttf", "cour.ttf");
            PDFont mono = monoPath.isPresent() ? PDType0Font.load(doc, monoPath.get().toFile())
                    : new PDType1Font(Standard14Fonts.FontName.COURIER);
            PDFont italic = loadMarkdownFont(doc, regular, "LiberationSans-Italic.ttf", "DejaVuSans-Oblique.ttf", "ariali.ttf");
            PDFont boldItalic = loadMarkdownFont(doc, bold, "LiberationSans-BoldItalic.ttf", "DejaVuSans-BoldOblique.ttf", "arialbi.ttf");
            float margin = 50f;
            float pageW = PDRectangle.A4.getWidth();
            float pageH = PDRectangle.A4.getHeight();
            float maxW = pageW - 2 * margin;

            PDPage page = new PDPage(PDRectangle.A4);
            doc.addPage(page);
            PDPageContentStream cs = new PDPageContentStream(doc, page);
            float cursorY = pageH - margin;

            try {
                for (StyledBlock block : blocks) {
                    if (block.kind() == BlockKind.RULE) {
                        if (cursorY < margin + 20f) {
                            cs.close();
                            page = new PDPage(PDRectangle.A4);
                            doc.addPage(page);
                            cs = new PDPageContentStream(doc, page);
                            cursorY = pageH - margin;
                        }
                        cs.setStrokingColor(Color.LIGHT_GRAY);
                        cs.moveTo(margin, cursorY);
                        cs.lineTo(pageW - margin, cursorY);
                        cs.stroke();
                        cursorY -= 14f;
                        continue;
                    }
                    PDFont font = switch (block.kind()) {
                        case H1, H2, H3 -> bold;
                        case CODE -> mono;
                        default -> regular;
                    };
                    float baseSize = switch (block.kind()) {
                        case H1 -> 18f;
                        case H2 -> 14f;
                        case H3 -> 12f;
                        case CODE -> 9.5f;
                        default -> 11f;
                    };
                    float fontSize = Math.max(6f, baseSize);
                    float lineHeight = fontSize * 1.4f;
                    float indent = (block.kind() == BlockKind.LIST_ITEM || block.kind() == BlockKind.ORDERED_ITEM) ? 16f : (block.kind() == BlockKind.CODE ? 12f : 0f);
                    String content = block.kind() == BlockKind.LIST_ITEM ? "• " + block.text() : block.text();
                    List<List<MarkdownGlyph>> wrapped = block.kind() == BlockKind.CODE
                            ? wrapPreformatted(content, font, fontSize, maxW - indent).stream()
                                    .map(line -> markdownGlyphs(line, font)).toList()
                            : wrapMarkdown(content, font, bold, italic, boldItalic, mono, fontSize, maxW - indent);

                    for (List<MarkdownGlyph> line : wrapped) {
                        if (cursorY - lineHeight < margin) {
                            cs.close();
                            page = new PDPage(PDRectangle.A4);
                            doc.addPage(page);
                            cs = new PDPageContentStream(doc, page);
                            cursorY = pageH - margin;
                        }
                        cs.beginText();
                        cs.setNonStrokingColor(Color.BLACK);
                        cs.newLineAtOffset(margin + indent, cursorY);
                        PDFont runFont = null;
                        StringBuilder runText = new StringBuilder();
                        for (MarkdownGlyph glyph : line) {
                            if (runFont != null && runFont != glyph.font()) {
                                cs.setFont(runFont, fontSize);
                                cs.showText(sanitizeForFont(runText.toString(), runFont));
                                runText.setLength(0);
                            }
                            runFont = glyph.font();
                            runText.append(glyph.text());
                        }
                        if (runFont != null) {
                            cs.setFont(runFont, fontSize);
                            cs.showText(sanitizeForFont(runText.toString(), runFont));
                        }
                        cs.endText();
                        cursorY -= lineHeight;
                    }
                    cursorY -= fontSize * 0.45f;
                }
            } finally {
                cs.close();
            }
            return loader.saveToBytes(doc);
        }
    }

    private PDFont loadFontOrDefault(PDDocument doc, boolean bold) throws IOException {
        Optional<Path> fontPath = bold
                ? fontService.findSystemFont("LiberationSans-Bold.ttf", "DejaVuSans-Bold.ttf", "arialbd.ttf", "calibrib.ttf")
                : fontService.findSystemFont("LiberationSans-Regular.ttf", "DejaVuSans.ttf", "NotoSans-Regular.ttf", "arial.ttf", "calibri.ttf");
        if (fontPath.isPresent()) {
            return PDType0Font.load(doc, fontPath.get().toFile());
        }
        return new PDType1Font(bold ? Standard14Fonts.FontName.HELVETICA_BOLD : Standard14Fonts.FontName.HELVETICA);
    }

    private void renderSvgIntoDocument(PDDocument doc, InputStream svgStream) throws Exception {
        DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance();
        dbf.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        dbf.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        dbf.setExpandEntityReferences(false);
        dbf.setNamespaceAware(true);
        Document xmlDoc = dbf.newDocumentBuilder().parse(svgStream);
        Element svg = xmlDoc.getDocumentElement();
        if (!"svg".equalsIgnoreCase(svg.getLocalName() != null ? svg.getLocalName() : svg.getTagName())) {
            throw PdfException.badRequest("invalid_svg", "Root element must be <svg>.");
        }

        float vbX = 0f;
        float vbY = 0f;
        float width = parseSvgDimension(svg.getAttribute("width"), 595f / 0.75f);
        float height = parseSvgDimension(svg.getAttribute("height"), 842f / 0.75f);
        float viewportW = width;
        float viewportH = height;
        String viewBox = svg.getAttribute("viewBox");
        if (viewBox != null && !viewBox.isBlank()) {
            List<Float> nums = parseNumbers(viewBox);
            if (nums.size() == 4 && nums.get(2) > 0 && nums.get(3) > 0) {
                vbX = nums.get(0);
                vbY = nums.get(1);
                width = nums.get(2);
                height = nums.get(3);
                if (svg.getAttribute("width").isBlank()) viewportW = width;
                if (svg.getAttribute("height").isBlank()) viewportH = height;
            }
        }

        if (!Float.isFinite(viewportW) || !Float.isFinite(viewportH) || viewportW <= 0 || viewportH <= 0) {
            throw PdfException.badRequest("invalid_svg", "SVG dimensions must be positive and finite.");
        }
        PDPage page = new PDPage(new PDRectangle(viewportW * 0.75f, viewportH * 0.75f));
        doc.addPage(page);
        PDFont font = loadFontOrDefault(doc, false);
        try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
            float sx = viewportW / width;
            float sy = viewportH / height;
            String aspect = svg.getAttribute("preserveAspectRatio").trim();
            float offsetX = 0;
            float offsetY = 0;
            if (!"none".equals(aspect)) {
                float scale = aspect.contains("slice") ? Math.max(sx, sy) : Math.min(sx, sy);
                sx = sy = scale;
                offsetX = aspect.contains("xMin") ? 0 : (viewportW - width * scale) * (aspect.contains("xMax") ? 1 : 0.5f);
                offsetY = aspect.contains("YMin") ? viewportH - height * scale
                        : (viewportH - height * scale) * (aspect.contains("YMax") ? 0 : 0.5f);
            }
            cs.transform(new Matrix(sx * 0.75f, 0, 0, sy * 0.75f, offsetX * 0.75f, offsetY * 0.75f));
            applySvgTransform(cs, svg.getAttribute("transform"), vbX, vbY, height);
            renderSvgChildren(cs, svg, vbX, vbY, height, font);
        }
    }

    private void renderSvgChildren(
            PDPageContentStream cs, Element parent, float vbX, float vbY, float pageH, PDFont font)
            throws IOException {
        NodeList children = parent.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node n = children.item(i);
            if (!(n instanceof Element el)) {
                continue;
            }
            String tag = (el.getLocalName() != null ? el.getLocalName() : el.getTagName()).toLowerCase(Locale.ROOT);
            cs.saveGraphicsState();
            try {
                applySvgTransform(cs, el.getAttribute("transform"), vbX, vbY, pageH);
                PDExtendedGraphicsState alpha = new PDExtendedGraphicsState();
                float opacity = svgOpacity(el);
                alpha.setNonStrokingAlphaConstant(opacity * parseSvgDimension(svgProperty(el, "fill-opacity"), 1f));
                alpha.setStrokingAlphaConstant(opacity * parseSvgDimension(svgProperty(el, "stroke-opacity"), 1f));
                cs.setGraphicsStateParameters(alpha);
            switch (tag) {
                case "g" -> renderSvgChildren(cs, el, vbX, vbY, pageH, font);
                case "rect" -> {
                    float x = parseSvgDimension(el.getAttribute("x"), 0f) - vbX;
                    float w = parseSvgDimension(el.getAttribute("width"), 0f);
                    float h = parseSvgDimension(el.getAttribute("height"), 0f);
                    float y = pageH - (parseSvgDimension(el.getAttribute("y"), 0f) - vbY) - h;
                    if (w > 0 && h > 0) {
                        String rxAttr = el.getAttribute("rx");
                        String ryAttr = el.getAttribute("ry");
                        float rx = rxAttr.isBlank() ? parseSvgDimension(ryAttr, 0f) : parseSvgDimension(rxAttr, 0f);
                        float ry = ryAttr.isBlank() ? rx : parseSvgDimension(ryAttr, 0f);
                        rx = Math.max(0f, Math.min(rx, w / 2f));
                        ry = Math.max(0f, Math.min(ry, h / 2f));
                        if (rx > 0f || ry > 0f) {
                            appendRoundedRectPath(cs, x, y, w, h, rx, ry);
                        } else {
                            cs.addRect(x, y, w, h);
                        }
                        paintSvgShape(cs, el);
                    }
                }
                case "circle" -> {
                    float cx = parseSvgDimension(el.getAttribute("cx"), 0f) - vbX;
                    float cy = pageH - (parseSvgDimension(el.getAttribute("cy"), 0f) - vbY);
                    float r = parseSvgDimension(el.getAttribute("r"), 0f);
                    if (r > 0) {
                        appendEllipsePath(cs, cx, cy, r, r);
                        paintSvgShape(cs, el);
                    }
                }
                case "ellipse" -> {
                    float cx = parseSvgDimension(el.getAttribute("cx"), 0f) - vbX;
                    float cy = pageH - (parseSvgDimension(el.getAttribute("cy"), 0f) - vbY);
                    float rx = parseSvgDimension(el.getAttribute("rx"), 0f);
                    float ry = parseSvgDimension(el.getAttribute("ry"), 0f);
                    if (rx > 0 && ry > 0) {
                        appendEllipsePath(cs, cx, cy, rx, ry);
                        paintSvgShape(cs, el);
                    }
                }
                case "line" -> {
                    String stroke = svgProperty(el, "stroke");
                    if (stroke.isBlank() || "none".equalsIgnoreCase(stroke)) continue;
                    float x1 = parseSvgDimension(el.getAttribute("x1"), 0f) - vbX;
                    float y1 = pageH - (parseSvgDimension(el.getAttribute("y1"), 0f) - vbY);
                    float x2 = parseSvgDimension(el.getAttribute("x2"), 0f) - vbX;
                    float y2 = pageH - (parseSvgDimension(el.getAttribute("y2"), 0f) - vbY);
                    cs.moveTo(x1, y1);
                    cs.lineTo(x2, y2);
                    applyStroke(cs, el, Color.BLACK);
                    cs.stroke();
                }
                case "polyline", "polygon" -> {
                    List<Float> pts = parseNumbers(el.getAttribute("points"));
                    if (pts.size() >= 4) {
                        cs.moveTo(pts.get(0) - vbX, pageH - (pts.get(1) - vbY));
                        for (int p = 2; p + 1 < pts.size(); p += 2) {
                            cs.lineTo(pts.get(p) - vbX, pageH - (pts.get(p + 1) - vbY));
                        }
                        if ("polygon".equals(tag)) {
                            cs.closePath();
                        }
                        paintSvgShape(cs, el);
                    }
                }
                case "path" -> {
                    drawBasicSvgPath(cs, el.getAttribute("d"), vbX, vbY, pageH);
                    paintSvgShape(cs, el);
                }
                case "text" -> {
                    String txt = el.getTextContent();
                    if (txt != null && !txt.isBlank() && !"none".equalsIgnoreCase(svgProperty(el, "fill"))) {
                        float x = parseSvgDimension(el.getAttribute("x"), 0f) - vbX;
                        float y = pageH - (parseSvgDimension(el.getAttribute("y"), 16f) - vbY);
                        float fs = parseSvgDimension(svgProperty(el, "font-size"), 14f);
                        Color fill = parseSvgColor(svgProperty(el, "fill"), Color.BLACK);
                        String anchor = svgProperty(el, "text-anchor");
                        float textWidth = safeTextWidth(font, txt.trim(), fs);
                        if ("middle".equals(anchor)) x -= textWidth / 2;
                        else if ("end".equals(anchor)) x -= textWidth;
                        cs.beginText();
                        cs.setFont(font, fs);
                        cs.setNonStrokingColor(fill);
                        cs.newLineAtOffset(x, y);
                        cs.showText(sanitizeForFont(txt.trim(), font));
                        cs.endText();
                    }
                }
                default -> {
                    
                }
            }
            } finally {
                cs.restoreGraphicsState();
            }
        }
    }

    private static void paintSvgShape(PDPageContentStream cs, Element el) throws IOException {
        String fillAttr = svgProperty(el, "fill");
        String strokeAttr = svgProperty(el, "stroke");
        boolean hasFill = !"none".equalsIgnoreCase(fillAttr);
        boolean hasStroke = strokeAttr != null && !strokeAttr.isBlank() && !"none".equalsIgnoreCase(strokeAttr);

        if (hasFill) {
            cs.setNonStrokingColor(parseSvgColor(fillAttr, Color.BLACK));
        }
        if (hasStroke) {
            applyStroke(cs, el, Color.BLACK);
        }
        boolean evenOdd = "evenodd".equals(svgProperty(el, "fill-rule"));
        if (hasFill && hasStroke) {
            if (evenOdd) cs.fillAndStrokeEvenOdd();
            else cs.fillAndStroke();
        } else if (hasFill) {
            if (evenOdd) cs.fillEvenOdd();
            else cs.fill();
        } else if (hasStroke) {
            cs.stroke();
        } else {
            PDExtendedGraphicsState invisible = new PDExtendedGraphicsState();
            invisible.setNonStrokingAlphaConstant(0f);
            cs.setGraphicsStateParameters(invisible);
            cs.fill();
        }
    }

    private static void applyStroke(PDPageContentStream cs, Element el, Color fallback) throws IOException {
        cs.setStrokingColor(parseSvgColor(svgProperty(el, "stroke"), fallback));
        cs.setLineWidth(Math.max(0f, parseSvgDimension(svgProperty(el, "stroke-width"), 1f)));
    }

    private static void appendRoundedRectPath(
            PDPageContentStream cs, float x, float y, float w, float h, float rx, float ry) throws IOException {
        float k = 0.55228475f;
        float kx = rx * k;
        float ky = ry * k;
        cs.moveTo(x + rx, y);
        cs.lineTo(x + w - rx, y);
        cs.curveTo(x + w - rx + kx, y, x + w, y + ry - ky, x + w, y + ry);
        cs.lineTo(x + w, y + h - ry);
        cs.curveTo(x + w, y + h - ry + ky, x + w - rx + kx, y + h, x + w - rx, y + h);
        cs.lineTo(x + rx, y + h);
        cs.curveTo(x + rx - kx, y + h, x, y + h - ry + ky, x, y + h - ry);
        cs.lineTo(x, y + ry);
        cs.curveTo(x, y + ry - ky, x + rx - kx, y, x + rx, y);
        cs.closePath();
    }

    private static void appendEllipsePath(PDPageContentStream cs, float cx, float cy, float rx, float ry)
            throws IOException {
        float k = 0.55228475f;
        cs.moveTo(cx + rx, cy);
        cs.curveTo(cx + rx, cy + k * ry, cx + k * rx, cy + ry, cx, cy + ry);
        cs.curveTo(cx - k * rx, cy + ry, cx - rx, cy + k * ry, cx - rx, cy);
        cs.curveTo(cx - rx, cy - k * ry, cx - k * rx, cy - ry, cx, cy - ry);
        cs.curveTo(cx + k * rx, cy - ry, cx + rx, cy - k * ry, cx + rx, cy);
        cs.closePath();
    }

    private static void drawBasicSvgPath(
            PDPageContentStream cs, String d, float vbX, float vbY, float pageH) throws IOException {
        if (d == null || d.isBlank()) {
            return;
        }
        SvgPathCursor cursor = new SvgPathCursor(d);
        float curX = 0f;
        float curY = 0f;
        float startX = 0f;
        float startY = 0f;
        float lastCtrlX = 0f;
        float lastCtrlY = 0f;
        char prevCmd = 0;
        char cmd = 'M';
        while (cursor.hasMore()) {
            if (cursor.isCommand()) {
                cmd = cursor.readCommand();
                if (cmd == 'Z' || cmd == 'z') {
                    cs.closePath();
                    curX = startX;
                    curY = startY;
                    prevCmd = cmd;
                }
                continue;
            }
            switch (cmd) {
                case 'M', 'm' -> {
                    Float nx = cursor.readNumber();
                    Float ny = cursor.readNumber();
                    if (nx == null || ny == null) return;
                    curX = cmd == 'm' ? curX + nx : nx;
                    curY = cmd == 'm' ? curY + ny : ny;
                    startX = curX;
                    startY = curY;
                    cs.moveTo(curX - vbX, pageH - (curY - vbY));
                    prevCmd = cmd;
                    cmd = cmd == 'm' ? 'l' : 'L';
                }
                case 'L', 'l' -> {
                    Float nx = cursor.readNumber();
                    Float ny = cursor.readNumber();
                    if (nx == null || ny == null) return;
                    curX = cmd == 'l' ? curX + nx : nx;
                    curY = cmd == 'l' ? curY + ny : ny;
                    cs.lineTo(curX - vbX, pageH - (curY - vbY));
                    prevCmd = cmd;
                }
                case 'H', 'h' -> {
                    Float nx = cursor.readNumber();
                    if (nx == null) return;
                    curX = cmd == 'h' ? curX + nx : nx;
                    cs.lineTo(curX - vbX, pageH - (curY - vbY));
                    prevCmd = cmd;
                }
                case 'V', 'v' -> {
                    Float ny = cursor.readNumber();
                    if (ny == null) return;
                    curY = cmd == 'v' ? curY + ny : ny;
                    cs.lineTo(curX - vbX, pageH - (curY - vbY));
                    prevCmd = cmd;
                }
                case 'C', 'c' -> {
                    Float a = cursor.readNumber(), b = cursor.readNumber(),
                            c = cursor.readNumber(), e = cursor.readNumber(),
                            f = cursor.readNumber(), g = cursor.readNumber();
                    if (a == null || b == null || c == null || e == null || f == null || g == null) return;
                    boolean rel = cmd == 'c';
                    float x1 = a + (rel ? curX : 0);
                    float y1 = b + (rel ? curY : 0);
                    float x2 = c + (rel ? curX : 0);
                    float y2 = e + (rel ? curY : 0);
                    float x3 = f + (rel ? curX : 0);
                    float y3 = g + (rel ? curY : 0);
                    cs.curveTo(x1 - vbX, pageH - (y1 - vbY), x2 - vbX, pageH - (y2 - vbY),
                            x3 - vbX, pageH - (y3 - vbY));
                    lastCtrlX = x2;
                    lastCtrlY = y2;
                    curX = x3;
                    curY = y3;
                    prevCmd = cmd;
                }
                case 'S', 's' -> {
                    Float c = cursor.readNumber(), e = cursor.readNumber(),
                            f = cursor.readNumber(), g = cursor.readNumber();
                    if (c == null || e == null || f == null || g == null) return;
                    boolean rel = cmd == 's';
                    boolean smooth = prevCmd == 'C' || prevCmd == 'c' || prevCmd == 'S' || prevCmd == 's';
                    float x1 = smooth ? (2f * curX - lastCtrlX) : curX;
                    float y1 = smooth ? (2f * curY - lastCtrlY) : curY;
                    float x2 = c + (rel ? curX : 0);
                    float y2 = e + (rel ? curY : 0);
                    float x3 = f + (rel ? curX : 0);
                    float y3 = g + (rel ? curY : 0);
                    cs.curveTo(x1 - vbX, pageH - (y1 - vbY), x2 - vbX, pageH - (y2 - vbY),
                            x3 - vbX, pageH - (y3 - vbY));
                    lastCtrlX = x2;
                    lastCtrlY = y2;
                    curX = x3;
                    curY = y3;
                    prevCmd = cmd;
                }
                case 'Q', 'q' -> {
                    Float a = cursor.readNumber(), b = cursor.readNumber(),
                            c = cursor.readNumber(), e = cursor.readNumber();
                    if (a == null || b == null || c == null || e == null) return;
                    boolean rel = cmd == 'q';
                    float qx = a + (rel ? curX : 0);
                    float qy = b + (rel ? curY : 0);
                    float x = c + (rel ? curX : 0);
                    float y = e + (rel ? curY : 0);
                    float cp1x = curX + (2f / 3f) * (qx - curX);
                    float cp1y = curY + (2f / 3f) * (qy - curY);
                    float cp2x = x + (2f / 3f) * (qx - x);
                    float cp2y = y + (2f / 3f) * (qy - y);
                    cs.curveTo(cp1x - vbX, pageH - (cp1y - vbY), cp2x - vbX, pageH - (cp2y - vbY),
                            x - vbX, pageH - (y - vbY));
                    lastCtrlX = qx;
                    lastCtrlY = qy;
                    curX = x;
                    curY = y;
                    prevCmd = cmd;
                }
                case 'T', 't' -> {
                    Float c = cursor.readNumber(), e = cursor.readNumber();
                    if (c == null || e == null) return;
                    boolean rel = cmd == 't';
                    boolean smooth = prevCmd == 'Q' || prevCmd == 'q' || prevCmd == 'T' || prevCmd == 't';
                    float qx = smooth ? (2f * curX - lastCtrlX) : curX;
                    float qy = smooth ? (2f * curY - lastCtrlY) : curY;
                    float x = c + (rel ? curX : 0);
                    float y = e + (rel ? curY : 0);
                    float cp1x = curX + (2f / 3f) * (qx - curX);
                    float cp1y = curY + (2f / 3f) * (qy - curY);
                    float cp2x = x + (2f / 3f) * (qx - x);
                    float cp2y = y + (2f / 3f) * (qy - y);
                    cs.curveTo(cp1x - vbX, pageH - (cp1y - vbY), cp2x - vbX, pageH - (cp2y - vbY),
                            x - vbX, pageH - (y - vbY));
                    lastCtrlX = qx;
                    lastCtrlY = qy;
                    curX = x;
                    curY = y;
                    prevCmd = cmd;
                }
                case 'A', 'a' -> {
                    Float rx = cursor.readNumber();
                    Float ry = cursor.readNumber();
                    Float xAxisRot = cursor.readNumber();
                    Boolean largeArc = cursor.readFlag();
                    Boolean sweep = cursor.readFlag();
                    Float nx = cursor.readNumber();
                    Float ny = cursor.readNumber();
                    if (rx == null || ry == null || xAxisRot == null || largeArc == null
                            || sweep == null || nx == null || ny == null) return;
                    boolean rel = cmd == 'a';
                    float x = nx + (rel ? curX : 0);
                    float y = ny + (rel ? curY : 0);
                    appendSvgArc(cs, curX, curY, rx, ry, xAxisRot, largeArc, sweep, x, y, vbX, vbY, pageH);
                    curX = x;
                    curY = y;
                    prevCmd = cmd;
                }
                default -> cursor.skipOne();
            }
        }
    }

    private static final class SvgPathCursor {
        private final String s;
        private int pos;

        SvgPathCursor(String s) {
            this.s = s;
        }

        boolean hasMore() {
            skipSeparators();
            return pos < s.length();
        }

        boolean isCommand() {
            skipSeparators();
            return pos < s.length() && Character.isLetter(s.charAt(pos));
        }

        char readCommand() {
            skipSeparators();
            return s.charAt(pos++);
        }

        void skipOne() {
            if (pos < s.length()) pos++;
        }

        Boolean readFlag() {
            skipSeparators();
            if (pos >= s.length()) return null;
            char c = s.charAt(pos);
            if (c == '0' || c == '1') {
                pos++;
                return c == '1';
            }
            return null;
        }

        Float readNumber() {
            skipSeparators();
            if (pos >= s.length()) return null;
            int start = pos;
            if (s.charAt(pos) == '+' || s.charAt(pos) == '-') pos++;
            boolean hasDigits = false;
            while (pos < s.length() && Character.isDigit(s.charAt(pos))) {
                pos++;
                hasDigits = true;
            }
            if (pos < s.length() && s.charAt(pos) == '.') {
                pos++;
                while (pos < s.length() && Character.isDigit(s.charAt(pos))) {
                    pos++;
                    hasDigits = true;
                }
            }
            if (!hasDigits) {
                pos = start;
                return null;
            }
            if (pos < s.length() && (s.charAt(pos) == 'e' || s.charAt(pos) == 'E')) {
                int expStart = pos;
                pos++;
                if (pos < s.length() && (s.charAt(pos) == '+' || s.charAt(pos) == '-')) pos++;
                int expDigits = pos;
                while (pos < s.length() && Character.isDigit(s.charAt(pos))) pos++;
                if (pos == expDigits) pos = expStart;
            }
            try {
                return Float.parseFloat(s.substring(start, pos));
            } catch (NumberFormatException ex) {
                return null;
            }
        }

        private void skipSeparators() {
            while (pos < s.length()) {
                char c = s.charAt(pos);
                if (c == ',' || Character.isWhitespace(c)) pos++;
                else break;
            }
        }
    }

    private static void appendSvgArc(
            PDPageContentStream cs,
            double x1, double y1,
            double rx, double ry,
            double xAxisRotDeg,
            boolean largeArcFlag,
            boolean sweepFlag,
            double x2, double y2,
            float vbX, float vbY, float pageH) throws IOException {
        if (x1 == x2 && y1 == y2) {
            return;
        }
        rx = Math.abs(rx);
        ry = Math.abs(ry);
        if (rx == 0 || ry == 0) {
            cs.lineTo((float) (x2 - vbX), (float) (pageH - (y2 - vbY)));
            return;
        }
        double phi = Math.toRadians(xAxisRotDeg % 360.0);
        double cosPhi = Math.cos(phi);
        double sinPhi = Math.sin(phi);

        double dx2 = (x1 - x2) / 2.0;
        double dy2 = (y1 - y2) / 2.0;
        double x1p = cosPhi * dx2 + sinPhi * dy2;
        double y1p = -sinPhi * dx2 + cosPhi * dy2;

        double rxSq = rx * rx;
        double rySq = ry * ry;
        double x1pSq = x1p * x1p;
        double y1pSq = y1p * y1p;
        double radiiCheck = x1pSq / rxSq + y1pSq / rySq;
        if (radiiCheck > 1.0) {
            double scale = Math.sqrt(radiiCheck);
            rx *= scale;
            ry *= scale;
            rxSq = rx * rx;
            rySq = ry * ry;
        }

        double sign = (largeArcFlag == sweepFlag) ? -1.0 : 1.0;
        double num = Math.max(0.0, rxSq * rySq - rxSq * y1pSq - rySq * x1pSq);
        double den = rxSq * y1pSq + rySq * x1pSq;
        double coef = den == 0.0 ? 0.0 : sign * Math.sqrt(num / den);
        double cxp = coef * ((rx * y1p) / ry);
        double cyp = coef * (-(ry * x1p) / rx);

        double cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2.0;
        double cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2.0;

        double ux = (x1p - cxp) / rx;
        double uy = (y1p - cyp) / ry;
        double vx = (-x1p - cxp) / rx;
        double vy = (-y1p - cyp) / ry;
        double theta1 = Math.atan2(uy, ux);
        double dTheta = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
        if (!sweepFlag && dTheta > 0) dTheta -= 2.0 * Math.PI;
        else if (sweepFlag && dTheta < 0) dTheta += 2.0 * Math.PI;

        int segments = Math.max(1, (int) Math.ceil(Math.abs(dTheta) / (Math.PI / 2.0)));
        double delta = dTheta / segments;
        double t = (4.0 / 3.0) * Math.tan(delta / 4.0);
        for (int s = 0; s < segments; s++) {
            double a1 = theta1 + s * delta;
            double a2 = a1 + delta;
            double cosA1 = Math.cos(a1);
            double sinA1 = Math.sin(a1);
            double cosA2 = Math.cos(a2);
            double sinA2 = Math.sin(a2);

            double p1x = cosA1 - t * sinA1;
            double p1y = sinA1 + t * cosA1;
            double p2x = cosA2 + t * sinA2;
            double p2y = sinA2 - t * cosA2;

            double c1x = cx + rx * cosPhi * p1x - ry * sinPhi * p1y;
            double c1y = cy + rx * sinPhi * p1x + ry * cosPhi * p1y;
            double c2x = cx + rx * cosPhi * p2x - ry * sinPhi * p2y;
            double c2y = cy + rx * sinPhi * p2x + ry * cosPhi * p2y;
            double ex = cx + rx * cosPhi * cosA2 - ry * sinPhi * sinA2;
            double ey = cy + rx * sinPhi * cosA2 + ry * cosPhi * sinA2;

            cs.curveTo((float) (c1x - vbX), (float) (pageH - (c1y - vbY)),
                    (float) (c2x - vbX), (float) (pageH - (c2y - vbY)),
                    (float) (ex - vbX), (float) (pageH - (ey - vbY)));
        }
    }

    private static List<StyledBlock> parseMarkdownBlocks(String markdown) {
        List<StyledBlock> blocks = new ArrayList<>();
        String[] lines = markdown.split("\\r?\\n");
        boolean inCode = false;
        StringBuilder codeBuf = new StringBuilder();
        StringBuilder paraBuf = new StringBuilder();

        for (String line : lines) {
            if (line.trim().startsWith("```")) {
                flushParagraph(paraBuf, blocks);
                if (inCode) {
                    blocks.add(new StyledBlock(BlockKind.CODE, codeBuf.toString()));
                    codeBuf.setLength(0);
                    inCode = false;
                } else {
                    inCode = true;
                }
                continue;
            }
            if (inCode) {
                codeBuf.append(line).append('\n');
                continue;
            }
            String trimmed = line.trim();
            if (trimmed.isEmpty()) {
                flushParagraph(paraBuf, blocks);
            } else if (trimmed.equals("---") || trimmed.equals("***")) {
                flushParagraph(paraBuf, blocks);
                blocks.add(new StyledBlock(BlockKind.RULE, ""));
            } else if (trimmed.startsWith("### ")) {
                flushParagraph(paraBuf, blocks);
                blocks.add(new StyledBlock(BlockKind.H3, trimmed.substring(4)));
            } else if (trimmed.startsWith("## ")) {
                flushParagraph(paraBuf, blocks);
                blocks.add(new StyledBlock(BlockKind.H2, trimmed.substring(3)));
            } else if (trimmed.startsWith("# ")) {
                flushParagraph(paraBuf, blocks);
                blocks.add(new StyledBlock(BlockKind.H1, trimmed.substring(2)));
            } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                flushParagraph(paraBuf, blocks);
                blocks.add(new StyledBlock(BlockKind.LIST_ITEM, trimmed.substring(2)));
            } else if (trimmed.matches("\\d+[.)]\\s+.*")) {
                flushParagraph(paraBuf, blocks);
                blocks.add(new StyledBlock(BlockKind.ORDERED_ITEM, trimmed));
            } else {
                if (!paraBuf.isEmpty()) {
                    paraBuf.append(' ');
                }
                paraBuf.append(trimmed);
            }
        }
        flushParagraph(paraBuf, blocks);
        if (!codeBuf.isEmpty()) {
            blocks.add(new StyledBlock(BlockKind.CODE, codeBuf.toString()));
        }
        return blocks;
    }

    private static byte[] readZipEntryBounded(ZipInputStream zis, long remainingTotalBudget) throws IOException {
        long limit = Math.min(MAX_ZIP_ENTRY_BYTES, remainingTotalBudget);
        if (limit <= 0) {
            throw new PdfException(HttpStatus.PAYLOAD_TOO_LARGE, "zip_limit_exceeded",
                    "ZIP archive decompressed size exceeds the 200 MB safety limit.");
        }
        byte[] buf = new byte[8192];
        var out = new ByteArrayOutputStream();
        long readTotal = 0L;
        int n;
        while ((n = zis.read(buf)) != -1) {
            readTotal += n;
            if (readTotal > limit) {
                throw new PdfException(HttpStatus.PAYLOAD_TOO_LARGE, "zip_limit_exceeded",
                        "ZIP archive decompressed content exceeds safe memory limits.");
            }
            out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    private PDFont loadMarkdownFont(PDDocument doc, PDFont fallback, String... names) throws IOException {
        Optional<Path> path = fontService.findSystemFont(names);
        return path.isPresent() ? PDType0Font.load(doc, path.get().toFile()) : fallback;
    }

    private static List<MarkdownGlyph> markdownGlyphs(String text, PDFont font) {
        return text.codePoints().mapToObj(cp -> new MarkdownGlyph(new String(Character.toChars(cp)), font)).toList();
    }

    private static List<List<MarkdownGlyph>> wrapMarkdown(String text, PDFont regular, PDFont bold,
            PDFont italic, PDFont boldItalic, PDFont mono, float size, float width) {
        List<MarkdownGlyph> glyphs = new ArrayList<>();
        
        Matcher matcher = Pattern.compile("\\*\\*\\*(.+?)\\*\\*\\*|\\*\\*(.+?)\\*\\*|__(.+?)__|\\*(.+?)\\*|(?<!\\w)_(.+?)_(?!\\w)|`([^`]+)`|\\[([^\\]]+)\\]\\(([^)]+)\\)").matcher(text);
        int end = 0;
        while (matcher.find()) {
            glyphs.addAll(markdownGlyphs(text.substring(end, matcher.start()), regular));
            if (matcher.group(1) != null) glyphs.addAll(markdownGlyphs(matcher.group(1), boldItalic));
            else if (matcher.group(2) != null) glyphs.addAll(markdownGlyphs(matcher.group(2), bold));
            else if (matcher.group(3) != null) glyphs.addAll(markdownGlyphs(matcher.group(3), bold));
            else if (matcher.group(4) != null) glyphs.addAll(markdownGlyphs(matcher.group(4), italic));
            else if (matcher.group(5) != null) glyphs.addAll(markdownGlyphs(matcher.group(5), italic));
            else if (matcher.group(6) != null) glyphs.addAll(markdownGlyphs(matcher.group(6), mono));
            else glyphs.addAll(markdownGlyphs(matcher.group(7) + " (" + matcher.group(8) + ")", regular));
            end = matcher.end();
        }
        glyphs.addAll(markdownGlyphs(text.substring(end), regular));
        List<List<MarkdownGlyph>> lines = new ArrayList<>();
        int start = 0;
        while (start < glyphs.size()) {
            float used = 0;
            int stop = start;
            int lastSpace = -1;
            while (stop < glyphs.size()) {
                MarkdownGlyph glyph = glyphs.get(stop);
                float advance = safeTextWidth(glyph.font(), glyph.text(), size);
                if (stop > start && used + advance > width) break;
                used += advance;
                if (glyph.text().isBlank()) lastSpace = stop;
                stop++;
            }
            if (stop < glyphs.size() && lastSpace > start) stop = lastSpace;
            lines.add(new ArrayList<>(glyphs.subList(start, stop)));
            start = stop;
            while (start < glyphs.size() && glyphs.get(start).text().isBlank()) start++;
        }
        if (lines.isEmpty()) lines.add(List.of());
        return lines;
    }

    private static List<String> wrapPreformatted(String text, PDFont font, float size, float width) {
        List<String> result = new ArrayList<>();
        for (String source : text.replace("\t", "    ").split("\n", -1)) {
            StringBuilder line = new StringBuilder();
            for (int cp : source.codePoints().toArray()) {
                String character = new String(Character.toChars(cp));
                if (!line.isEmpty() && safeTextWidth(font, line + character, size) > width) {
                    result.add(line.toString());
                    line.setLength(0);
                }
                line.append(character);
            }
            result.add(line.toString());
        }
        return result;
    }

    private static int comparePageNames(String left, String right) {
        Matcher a = Pattern.compile("\\d+|\\D+").matcher(left.toLowerCase(Locale.ROOT));
        Matcher b = Pattern.compile("\\d+|\\D+").matcher(right.toLowerCase(Locale.ROOT));
        while (a.find() && b.find()) {
            String x = a.group();
            String y = b.group();
            int comparison;
            if (Character.isDigit(x.charAt(0)) && Character.isDigit(y.charAt(0))) {
                comparison = new java.math.BigInteger(x).compareTo(new java.math.BigInteger(y));
            } else {
                comparison = x.compareTo(y);
            }
            if (comparison != 0) return comparison;
        }
        return left.compareToIgnoreCase(right);
    }

    private static String localSvgProperty(Element element, String name) {
        String value = element.getAttribute(name);
        for (String declaration : element.getAttribute("style").split(";")) {
            int colon = declaration.indexOf(':');
            if (colon > 0 && declaration.substring(0, colon).trim().equals(name)) {
                value = declaration.substring(colon + 1).trim();
            }
        }
        return value;
    }

    private static String svgProperty(Element element, String name) {
        String value = localSvgProperty(element, name);
        if (!value.isBlank() && !"inherit".equals(value)) return value;
        return element.getParentNode() instanceof Element parent ? svgProperty(parent, name) : "";
    }

    private static float svgOpacity(Element element) {
        float opacity = Math.max(0, Math.min(1, parseSvgDimension(localSvgProperty(element, "opacity"), 1f)));
        return element.getParentNode() instanceof Element parent ? opacity * svgOpacity(parent) : opacity;
    }

    private static void applySvgTransform(PDPageContentStream cs, String raw, float vbX, float vbY, float pageH) throws IOException {
        AffineTransform transform = new AffineTransform();
        Matcher matcher = Pattern.compile("([a-zA-Z]+)\\s*\\(([^)]*)\\)").matcher(raw);
        while (matcher.find()) {
            List<Float> v = parseNumbers(matcher.group(2));
            switch (matcher.group(1)) {
                case "matrix" -> {
                    if (v.size() == 6) transform.concatenate(new AffineTransform(v.get(0), v.get(1), v.get(2), v.get(3), v.get(4), v.get(5)));
                }
                case "translate" -> {
                    if (!v.isEmpty()) transform.translate(v.get(0), v.size() > 1 ? v.get(1) : 0);
                }
                case "scale" -> {
                    if (!v.isEmpty()) transform.scale(v.get(0), v.size() > 1 ? v.get(1) : v.get(0));
                }
                case "rotate" -> {
                    if (v.size() == 3) transform.rotate(Math.toRadians(v.get(0)), v.get(1), v.get(2));
                    else if (v.size() == 1) transform.rotate(Math.toRadians(v.get(0)));
                }
                case "skewX" -> { if (v.size() == 1) transform.shear(Math.tan(Math.toRadians(v.get(0))), 0); }
                case "skewY" -> { if (v.size() == 1) transform.shear(0, Math.tan(Math.toRadians(v.get(0)))); }
                default -> { }
            }
        }
        AffineTransform flip = new AffineTransform(1, 0, 0, -1, -vbX, pageH + vbY);
        AffineTransform result = new AffineTransform(flip);
        result.concatenate(transform);
        
        result.concatenate(new AffineTransform(1, 0, 0, -1, vbX, pageH + vbY));
        cs.transform(new Matrix(result));
    }

    private static float safeTextWidth(PDFont font, String text, float fontSize) {
        try {
            return (font.getStringWidth(sanitizeForFont(text, font)) / 1000f) * fontSize;
        } catch (Exception ex) {
            return text.length() * fontSize * 0.55f;
        }
    }

    private static String sanitizeForFont(String text, PDFont font) {
        if (font instanceof PDType0Font) {
            return text;
        }
        StringBuilder sb = new StringBuilder(text.length());
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            sb.append(c >= 32 && c <= 255 ? c : '?');
        }
        return sb.toString();
    }

    private static void flushParagraph(StringBuilder paraBuf, List<StyledBlock> blocks) {
        if (!paraBuf.isEmpty()) {
            blocks.add(new StyledBlock(BlockKind.PARAGRAPH, paraBuf.toString().trim()));
            paraBuf.setLength(0);
        }
    }

    private static BufferedImage renderStitchedSingleImage(
            PDDocument doc,
            PDFRenderer renderer,
            List<Integer> pages,
            int renderDpi,
            ImageType imageType) throws IOException {
        double scale = renderDpi / 72.0;
        int maxW = 1;
        long totalH = 0L;
        for (int p : pages) {
            PDRectangle box = PdfPageService.effectiveRotatedBox(doc.getPage(p - 1));
            int pw = Math.max(1, (int) Math.floor(box.getWidth() * scale));
            int ph = Math.max(1, (int) Math.floor(box.getHeight() * scale));
            maxW = Math.max(maxW, pw);
            totalH += ph;
            if (totalH > MAX_SINGLE_IMAGE_HEIGHT || (long) maxW * totalH > MAX_SINGLE_IMAGE_PIXELS) {
                throw PdfException.unprocessable("image_too_large",
                        "Combined single image exceeds safe memory limit (100 MP / 65500 px). "
                                + "Reduce DPI, select fewer pages, or use singleOrMultiple=multiple.");
            }
        }

        int bufType = imageType == ImageType.GRAY ? BufferedImage.TYPE_BYTE_GRAY
                : (imageType == ImageType.BINARY ? BufferedImage.TYPE_BYTE_BINARY : BufferedImage.TYPE_INT_RGB);
        BufferedImage combined = new BufferedImage(maxW, (int) totalH, bufType);
        Graphics2D g = combined.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, combined.getWidth(), combined.getHeight());
        int y = 0;
        for (int p : pages) {
            BufferedImage pageImg = renderer.renderImageWithDPI(p - 1, renderDpi, imageType);
            int x = Math.max(0, (maxW - pageImg.getWidth()) / 2);
            g.drawImage(pageImg, x, y, null);
            y += pageImg.getHeight();
            pageImg.flush();
        }
        g.dispose();
        return combined;
    }

    private static BufferedImage convertImageColor(BufferedImage src, String colorType) {
        if ("greyscale".equals(colorType)) {
            BufferedImage gray = new BufferedImage(src.getWidth(), src.getHeight(), BufferedImage.TYPE_BYTE_GRAY);
            Graphics2D g = gray.createGraphics();
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, src.getWidth(), src.getHeight());
            g.drawImage(src, 0, 0, null);
            g.dispose();
            return gray;
        }
        if ("blackwhite".equals(colorType)) {
            BufferedImage bw = new BufferedImage(src.getWidth(), src.getHeight(), BufferedImage.TYPE_BYTE_BINARY);
            Graphics2D g = bw.createGraphics();
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, src.getWidth(), src.getHeight());
            g.drawImage(src, 0, 0, null);
            g.dispose();
            return bw;
        }
        return src;
    }

    private static BufferedImage toRgb(BufferedImage src) {
        if (src.getType() == BufferedImage.TYPE_INT_RGB || src.getType() == BufferedImage.TYPE_BYTE_GRAY) {
            return src;
        }
        BufferedImage rgb = new BufferedImage(src.getWidth(), src.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = rgb.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, src.getWidth(), src.getHeight());
        g.drawImage(src, 0, 0, null);
        g.dispose();
        return rgb;
    }

    private static String normalizeColorType(String colorType) {
        if (colorType == null || colorType.isBlank()) {
            return "color";
        }
        String norm = colorType.trim().toLowerCase(Locale.ROOT);
        if ("grayscale".equals(norm) || "greyscale".equals(norm)) {
            return "greyscale";
        }
        if ("color".equals(norm) || "blackwhite".equals(norm)) {
            return norm;
        }
        throw PdfException.badRequest("invalid_color_type",
                "colorType must be color, greyscale/grayscale, or blackwhite.");
    }

    private static MediaType mediaTypeForImage(String format) {
        return switch (format) {
            case "jpeg" -> MediaType.IMAGE_JPEG;
            case "gif" -> MediaType.IMAGE_GIF;
            case "tiff" -> MediaType.parseMediaType("image/tiff");
            case "bmp" -> MediaType.parseMediaType("image/bmp");
            default -> MediaType.IMAGE_PNG;
        };
    }

    private static float parseSvgDimension(String raw, float fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        Matcher m = NUMBER_PATTERN.matcher(raw);
        if (!m.find()) return fallback;
        float value = Float.parseFloat(m.group());
        String unit = raw.substring(m.end()).trim().toLowerCase(Locale.ROOT);
        return switch (unit) {
            case "in" -> value * 96f;
            case "cm" -> value * 96f / 2.54f;
            case "mm" -> value * 96f / 25.4f;
            case "pt" -> value * 96f / 72f;
            case "pc" -> value * 16f;
            case "%" -> fallback * value / 100f;
            default -> value;
        };
    }

    private static List<Float> parseNumbers(String raw) {
        List<Float> list = new ArrayList<>();
        if (raw == null || raw.isBlank()) {
            return list;
        }
        Matcher m = NUMBER_PATTERN.matcher(raw);
        while (m.find()) {
            list.add(Float.parseFloat(m.group()));
        }
        return list;
    }

    private static Color parseSvgColor(String raw, Color fallback) {
        if (raw == null || raw.isBlank() || "none".equalsIgnoreCase(raw)) {
            return fallback;
        }
        String clean = raw.trim();
        if (clean.startsWith("#")) {
            clean = clean.substring(1);
            if (clean.length() == 3) {
                clean = "" + clean.charAt(0) + clean.charAt(0)
                        + clean.charAt(1) + clean.charAt(1)
                        + clean.charAt(2) + clean.charAt(2);
            }
            if (clean.length() == 6) {
                try {
                    return new Color(Integer.parseInt(clean, 16));
                } catch (NumberFormatException ignored) {
                    return fallback;
                }
            }
        }
        String lowerClean = clean.toLowerCase(Locale.ROOT);
        if ((lowerClean.startsWith("rgb(") || lowerClean.startsWith("rgba(")) && clean.endsWith(")")) {
            int open = clean.indexOf('(');
            String inner = clean.substring(open + 1, clean.length() - 1).trim();
            String[] parts = inner.split("[,\\s/]+");
            if (parts.length >= 3) {
                try {
                    int r = parseRgbComponent(parts[0]);
                    int g = parseRgbComponent(parts[1]);
                    int b = parseRgbComponent(parts[2]);
                    return new Color(r, g, b);
                } catch (NumberFormatException ignored) {
                    return fallback;
                }
            }
        }
        return switch (clean.toLowerCase(Locale.ROOT)) {
            case "black" -> Color.BLACK;
            case "white" -> Color.WHITE;
            case "red" -> Color.RED;
            case "green" -> new Color(0x008000);
            case "lime" -> Color.GREEN;
            case "yellow" -> Color.YELLOW;
            case "orange" -> Color.ORANGE;
            case "purple" -> new Color(0x800080);
            case "navy" -> new Color(0x000080);
            case "silver" -> new Color(0xC0C0C0);
            case "blue" -> Color.BLUE;
            case "gray", "grey" -> Color.GRAY;
            default -> fallback;
        };
    }

    private static int parseRgbComponent(String raw) {
        String s = raw.trim();
        float value = s.endsWith("%")
                ? Float.parseFloat(s.substring(0, s.length() - 1)) * 2.55f
                : Float.parseFloat(s);
        return Math.max(0, Math.min(255, Math.round(value)));
    }

    private static boolean isJpegBytes(byte[] data) {
        return data != null && data.length >= 3
                && (data[0] & 0xFF) == 0xFF
                && (data[1] & 0xFF) == 0xD8
                && (data[2] & 0xFF) == 0xFF;
    }

    private enum BlockKind { H1, H2, H3, PARAGRAPH, LIST_ITEM, ORDERED_ITEM, CODE, RULE }

    private record MarkdownGlyph(String text, PDFont font) {}

    private record StyledBlock(BlockKind kind, String text) {}

    private record NamedBytes(String name, byte[] bytes) {}

    public record PdfToImagesResult(byte[] bytes, MediaType mediaType, String filename) {}

    public record SvgConversionResult(byte[] bytes, MediaType mediaType, String filename) {}
}
