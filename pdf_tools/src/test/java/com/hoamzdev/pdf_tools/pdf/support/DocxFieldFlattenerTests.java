package com.hoamzdev.pdf_tools.pdf.support;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import static org.assertj.core.api.Assertions.assertThat;

class DocxFieldFlattenerTests {
    private final DocxFieldFlattener flattener = new DocxFieldFlattener();

    @TempDir
    Path tempDir;

    @Test
    void flattensComplexAndSimpleStyleRefAndSeqFieldsWhilePreservingOtherFields() throws IOException {
        String documentXml = """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                  <w:body>
                    <w:p>
                      <w:r><w:t xml:space="preserve">Bảng </w:t></w:r>
                      <w:r><w:fldChar w:fldCharType="begin"/></w:r>
                      <w:r><w:instrText xml:space="preserve"> STYLEREF 1 \\s </w:instrText></w:r>
                      <w:r><w:fldChar w:fldCharType="separate"/></w:r>
                      <w:r><w:rPr><w:noProof/></w:rPr><w:t>1</w:t></w:r>
                      <w:r><w:fldChar w:fldCharType="end"/></w:r>
                      <w:r><w:t>.</w:t></w:r>
                      <w:r><w:fldChar w:fldCharType="begin"/></w:r>
                      <w:r><w:instrText xml:space="preserve"> SEQ Bảng \\* ARABIC \\s 1 </w:instrText></w:r>
                      <w:r><w:fldChar w:fldCharType="separate"/></w:r>
                      <w:r><w:rPr><w:noProof/></w:rPr><w:t>9</w:t></w:r>
                      <w:r><w:fldChar w:fldCharType="end"/></w:r>
                      <w:r><w:t>. Ma trận truy vết yêu cầu</w:t></w:r>
                    </w:p>
                    <w:p>
                      <w:r><w:t xml:space="preserve">Hình </w:t></w:r>
                      <w:fldSimple w:instr=" STYLEREF 1 \\s "><w:r><w:t>2</w:t></w:r></w:fldSimple>
                      <w:r><w:t>.</w:t></w:r>
                      <w:fldSimple w:instr=" SEQ Hình \\* ARABIC \\s 1 "><w:r><w:t>1</w:t></w:r></w:fldSimple>
                      <w:r><w:t>. Biểu đồ</w:t></w:r>
                    </w:p>
                    <w:p>
                      <w:r><w:fldChar w:fldCharType="begin"/></w:r>
                      <w:r><w:instrText xml:space="preserve"> PAGEREF _Toc1 \\h </w:instrText></w:r>
                      <w:r><w:fldChar w:fldCharType="separate"/></w:r>
                      <w:r><w:t>14</w:t></w:r>
                      <w:r><w:fldChar w:fldCharType="end"/></w:r>
                    </w:p>
                  </w:body>
                </w:document>
                """;
        String footerXml = """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                  <w:p>
                    <w:fldSimple w:instr=" STYLEREF 1 \\s "><w:r><w:t>1</w:t></w:r></w:fldSimple>
                  </w:p>
                </w:ftr>
                """;

        Path docx = tempDir.resolve("sample.docx");
        writeZip(docx, Map.of(
                "word/document.xml", documentXml.getBytes(StandardCharsets.UTF_8),
                "word/footer1.xml", footerXml.getBytes(StandardCharsets.UTF_8)
        ));

        boolean modified = flattener.flattenCaptionFieldsInPlace(docx);
        assertThat(modified).isTrue();

        Map<String, String> entries = readZipText(docx);
        String outDoc = entries.get("word/document.xml");
        assertThat(outDoc).doesNotContain("STYLEREF");
        assertThat(outDoc).doesNotContain("SEQ Bảng");
        assertThat(outDoc).doesNotContain("SEQ Hình");
        assertThat(outDoc).contains("PAGEREF _Toc1");
        assertThat(outDoc).contains("<w:t>1</w:t>");
        assertThat(outDoc).contains("<w:t>9</w:t>");
        assertThat(outDoc).contains("<w:t>2</w:t>");
        assertThat(outDoc).contains(". Ma trận truy vết yêu cầu");
        assertThat(outDoc).contains(". Biểu đồ");

        assertThat(entries.get("word/footer1.xml")).contains("STYLEREF 1");
    }

    @Test
    void leavesEmptyCachedValuesAndNonCaptionDocsUntouched() throws IOException {
        String documentXml = """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                  <w:body>
                    <w:p>
                      <w:fldSimple w:instr=" STYLEREF 1 \\s "><w:r><w:t>   </w:t></w:r></w:fldSimple>
                    </w:p>
                  </w:body>
                </w:document>
                """;
        Path docx = tempDir.resolve("empty-cache.docx");
        writeZip(docx, Map.of("word/document.xml", documentXml.getBytes(StandardCharsets.UTF_8)));

        boolean modified = flattener.flattenCaptionFieldsInPlace(docx);
        assertThat(modified).isFalse();
        assertThat(readZipText(docx).get("word/document.xml")).contains("STYLEREF");
    }

    private static void writeZip(Path path, Map<String, byte[]> entries) throws IOException {
        try (ZipOutputStream zos = new ZipOutputStream(Files.newOutputStream(path))) {
            for (var e : entries.entrySet()) {
                zos.putNextEntry(new ZipEntry(e.getKey()));
                zos.write(e.getValue());
                zos.closeEntry();
            }
        }
    }

    private static Map<String, String> readZipText(Path path) throws IOException {
        Map<String, String> result = new LinkedHashMap<>();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(Files.readAllBytes(path)))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                result.put(entry.getName(), new String(zis.readAllBytes(), StandardCharsets.UTF_8));
            }
        }
        return result;
    }
}
