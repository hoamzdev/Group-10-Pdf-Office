package com.hoamzdev.pdf_tools.pdf.support;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.transform.OutputKeys;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

/**
 * Replaces Word STYLEREF and SEQ fields in {@code word/document.xml} with their
 * cached display values before invoking LibreOffice. LibreOffice can mis-evaluate
 * {@code STYLEREF 1 \s} (inserting the full Heading 1 text instead of the chapter
 * number) and fail to reset {@code SEQ ... \s 1} numbering at new chapters.
 *
 * <p>Only {@code word/document.xml} is modified; headers and footers are left
 * intact because their cached values can vary per page/section.
 */
@Component
public class DocxFieldFlattener {
    private static final Logger log = LoggerFactory.getLogger(DocxFieldFlattener.class);
    private static final String DOCUMENT_XML = "word/document.xml";
    private static final String W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

    public boolean flattenCaptionFieldsInPlace(Path docxPath) {
        if (docxPath == null || !Files.isRegularFile(docxPath)) {
            return false;
        }
        Path tempZip = docxPath.resolveSibling(docxPath.getFileName() + ".flattened.tmp");
        boolean modified = false;
        try {
            try (ZipInputStream zis = new ZipInputStream(Files.newInputStream(docxPath));
                 ZipOutputStream zos = new ZipOutputStream(Files.newOutputStream(tempZip))) {
                ZipEntry entry;
                while ((entry = zis.getNextEntry()) != null) {
                    ZipEntry outEntry = new ZipEntry(entry.getName());
                    if (entry.getComment() != null) {
                        outEntry.setComment(entry.getComment());
                    }
                    zos.putNextEntry(outEntry);
                    if (DOCUMENT_XML.equals(entry.getName())) {
                        byte[] original = zis.readAllBytes();
                        byte[] updated = flattenDocumentXml(original);
                        if (updated != null) {
                            zos.write(updated);
                            modified = true;
                        } else {
                            zos.write(original);
                        }
                    } else {
                        zis.transferTo(zos);
                    }
                    zos.closeEntry();
                }
            }
            if (modified) {
                Files.move(tempZip, docxPath, StandardCopyOption.REPLACE_EXISTING);
            } else {
                Files.deleteIfExists(tempZip);
            }
            return modified;
        } catch (Exception ex) {
            log.warn("Could not pre-process DOCX caption fields for '{}'; falling back to original file: {}",
                    docxPath.getFileName(), ex.getMessage());
            try {
                Files.deleteIfExists(tempZip);
            } catch (IOException ignored) {
                // ignore cleanup error
            }
            return false;
        }
    }

    byte[] flattenDocumentXml(byte[] xmlBytes) throws Exception {
        DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance();
        dbf.setNamespaceAware(true);
        dbf.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        dbf.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        dbf.setFeature("http://xml.org/sax/features/external-general-entities", false);
        dbf.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
        dbf.setExpandEntityReferences(false);

        Document doc;
        try (InputStream in = new java.io.ByteArrayInputStream(xmlBytes)) {
            doc = dbf.newDocumentBuilder().parse(in);
        }

        boolean changed = flattenSimpleFields(doc);
        changed |= flattenComplexFields(doc.getDocumentElement());
        if (!changed) {
            return null;
        }

        TransformerFactory tf = TransformerFactory.newInstance();
        tf.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        Transformer transformer = tf.newTransformer();
        transformer.setOutputProperty(OutputKeys.ENCODING, "UTF-8");
        transformer.setOutputProperty(OutputKeys.OMIT_XML_DECLARATION, "no");

        ByteArrayOutputStream out = new ByteArrayOutputStream(xmlBytes.length);
        transformer.transform(new DOMSource(doc), new StreamResult(out));
        return out.toByteArray();
    }

    private static boolean flattenSimpleFields(Document doc) {
        NodeList simpleFields = doc.getElementsByTagNameNS(W_NS, "fldSimple");
        List<Element> targets = new ArrayList<>();
        for (int i = 0; i < simpleFields.getLength(); i++) {
            if (simpleFields.item(i) instanceof Element el) {
                String instr = el.getAttributeNS(W_NS, "instr");
                if (instr.isEmpty()) {
                    instr = el.getAttribute("w:instr");
                }
                if (shouldFlatten(instr) && hasNonBlankText(el)) {
                    targets.add(el);
                }
            }
        }
        for (Element el : targets) {
            Node parent = el.getParentNode();
            if (parent == null) {
                continue;
            }
            while (el.getFirstChild() != null) {
                parent.insertBefore(el.getFirstChild(), el);
            }
            parent.removeChild(el);
        }
        return !targets.isEmpty();
    }

    private static boolean flattenComplexFields(Element root) {
        boolean changed = false;
        NodeList paragraphs = root.getElementsByTagNameNS(W_NS, "p");
        for (int i = 0; i < paragraphs.getLength(); i++) {
            if (paragraphs.item(i) instanceof Element p) {
                changed |= flattenComplexFieldsInContainer(p);
            }
        }
        return changed;
    }

    private static boolean flattenComplexFieldsInContainer(Element container) {
        boolean changed = false;
        int idx = 0;
        while (idx < container.getChildNodes().getLength()) {
            Node node = container.getChildNodes().item(idx);
            if (!isFieldCharType(node, "begin")) {
                idx++;
                continue;
            }

            int depth = 1;
            int separateIdx = -1;
            int endIdx = -1;
            StringBuilder instr = new StringBuilder();
            boolean nestedField = false;

            for (int j = idx + 1; j < container.getChildNodes().getLength(); j++) {
                Node cur = container.getChildNodes().item(j);
                if (isFieldCharType(cur, "begin")) {
                    depth++;
                    nestedField = true;
                } else if (isFieldCharType(cur, "separate")) {
                    if (depth == 1 && separateIdx == -1) {
                        separateIdx = j;
                    }
                } else if (isFieldCharType(cur, "end")) {
                    depth--;
                    if (depth == 0) {
                        endIdx = j;
                        break;
                    }
                } else if (depth == 1 && separateIdx == -1 && cur instanceof Element curEl) {
                    NodeList instrNodes = curEl.getElementsByTagNameNS(W_NS, "instrText");
                    for (int k = 0; k < instrNodes.getLength(); k++) {
                        instr.append(instrNodes.item(k).getTextContent());
                    }
                }
            }

            if (endIdx != -1 && separateIdx != -1 && !nestedField && shouldFlatten(instr.toString())) {
                List<Node> resultNodes = new ArrayList<>();
                boolean hasText = false;
                for (int j = separateIdx + 1; j < endIdx; j++) {
                    Node res = container.getChildNodes().item(j);
                    resultNodes.add(res);
                    if (hasNonBlankText(res)) {
                        hasText = true;
                    }
                }
                if (hasText) {
                    List<Node> toRemove = new ArrayList<>();
                    for (int j = idx; j <= separateIdx; j++) {
                        toRemove.add(container.getChildNodes().item(j));
                    }
                    Node endNode = container.getChildNodes().item(endIdx);
                    for (Node rem : toRemove) {
                        container.removeChild(rem);
                    }
                    container.removeChild(endNode);
                    changed = true;
                    idx += resultNodes.size();
                    continue;
                }
            }
            idx++;
        }
        return changed;
    }

    static boolean shouldFlatten(String instr) {
        if (instr == null) {
            return false;
        }
        String trimmed = instr.trim().toUpperCase(Locale.ROOT);
        return trimmed.startsWith("STYLEREF ") || trimmed.startsWith("SEQ ");
    }

    private static boolean isFieldCharType(Node node, String expectedType) {
        if (!(node instanceof Element el)) {
            return false;
        }
        if (!W_NS.equals(el.getNamespaceURI()) || !"r".equals(el.getLocalName())) {
            return false;
        }
        NodeList fldChars = el.getElementsByTagNameNS(W_NS, "fldChar");
        if (fldChars.getLength() != 1) {
            return false;
        }
        Element fc = (Element) fldChars.item(0);
        String type = fc.getAttributeNS(W_NS, "fldCharType");
        if (type.isEmpty()) {
            type = fc.getAttribute("w:fldCharType");
        }
        return expectedType.equals(type);
    }

    private static boolean hasNonBlankText(Node node) {
        if (!(node instanceof Element el)) {
            return false;
        }
        NodeList texts = el.getElementsByTagNameNS(W_NS, "t");
        for (int i = 0; i < texts.getLength(); i++) {
            String t = texts.item(i).getTextContent();
            if (t != null && !t.isBlank()) {
                return true;
            }
        }
        return false;
    }
}
