import { 
  Document, 
  Packer, 
  Paragraph, 
  TextRun, 
  AlignmentType, 
  Table, 
  TableRow, 
  TableCell, 
  WidthType, 
  BorderStyle,
  convertMillimetersToTwip,
  PageOrientation,
  UnderlineType,
  Header, 
  PageNumber,
  VerticalAlign,
  PageBreak,
  TableLayoutType,
  VerticalMergeType
} from "docx";
import { ParsedDocData, DocStandard } from "../types";

// Decree 30/2020/NĐ-CP Standard Constants
const FONT_FAMILY = "Times New Roman";

const FONT_OPTS = {
    ascii: FONT_FAMILY,
    hAnsi: FONT_FAMILY,
    cs: FONT_FAMILY,
    eastAsia: FONT_FAMILY,
};

// Sizes in Half-points (e.g., 24 = 12pt)
const SZ_PT_11 = 22;
const SZ_PT_12 = 24;
const SZ_PT_13 = 26;
const SZ_PT_14 = 28;
const SZ_PT_15 = 30; 
const SZ_PT_18 = 36;

const MARGIN_TOP = convertMillimetersToTwip(20);
const MARGIN_BOTTOM = convertMillimetersToTwip(20);
const MARGIN_LEFT = convertMillimetersToTwip(30);
const MARGIN_RIGHT = convertMillimetersToTwip(15);

export interface DocGenOptions {
  lineStyle?: "single" | "double" | "thick";
  mottoSpacing?: number; 
  abstractSpacing?: number; 
  standard?: DocStandard;
}

const createMultiLineTextRuns = (text: string, fontOpts: any, size: number, bold: boolean = false, italics: boolean = false) => {
    if (!text) return [];
    return text.split('\n').map((line, index) => {
        return new TextRun({
            text: line.trim(),
            font: fontOpts,
            size: size,
            bold: bold,
            italics: italics,
            break: index > 0 ? 1 : 0
        });
    });
};

const abbreviateAgencyName = (text: string) => {
    if (!text) return "";
    let processed = text.toUpperCase();
    processed = processed.replace(/ỦY\s+BAN\s+NHÂN\s+DÂN/g, "UBND");
    processed = processed.replace(/HỘI\s+ĐỒNG\s+NHÂN\s+DÂN/g, "HĐND");
    processed = processed.replace(/TÒA\s+ÁN\s+NHÂN\s+DÂN/g, "TAND");
    processed = processed.replace(/VIỆN\s+KIỂM\s+SÁT\s+NHÂN\s+DÂN/g, "VKSND");
    processed = processed.replace(/BAN\s+CHẤP\s+HÀNH/g, "BCH");
    processed = processed.replace(/MẶT\s+TRẬN\s+TỔ\s+QUỐC/g, "MTTQ");
    processed = processed.replace(/TRUNG\s+HỌC\s+PHỔ\s+THÔNG/g, "THPT");
    processed = processed.replace(/TRUNG\s+HỌC\s+CƠ\s+SỞ/g, "THCS");
    return processed;
};

// --- Helper: Check if string is a Markdown Table ---
const isMarkdownTable = (text: string): boolean => {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return false;
    if (!lines[0].includes('|')) return false;
    if (!/^[\s|:-]+$/.test(lines[1])) return false;
    return true;
};

// --- Helper: Check if string is an HTML Table ---
const isHtmlTable = (text: string): boolean => {
    const clean = text.trim();
    return clean.toLowerCase().startsWith("<table") && clean.toLowerCase().endsWith("</table>");
};

// --- Helper: Convert HTML Table to Docx Table with Rowspan/Colspan ---
const createTableFromHtml = (htmlString: string, fontSize: number) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlString, 'text/html');
    const table = doc.querySelector('table');
    if (!table) return new Paragraph("Lỗi xử lý bảng biểu.");

    const rows = Array.from(table.querySelectorAll('tr'));
    
    // Map: columnIndex -> remainingRows to skip
    const activeRowSpans: { remaining: number, colSpan: number }[] = []; 
    
    const docxRows = rows.map((tr, rowIndex) => {
        const cells = Array.from(tr.children) as HTMLElement[]; // th or td
        const docxCells: TableCell[] = [];
        
        let cellIndex = 0; 
        let gridColIndex = 0; 
        
        // Loop until we process all HTML cells or fill active rowspans
        while (cellIndex < cells.length || (activeRowSpans[gridColIndex] && activeRowSpans[gridColIndex].remaining > 0)) {
            
            // 1. Check if current grid column is occupied by a rowspan from above
            if (activeRowSpans[gridColIndex] && activeRowSpans[gridColIndex].remaining > 0) {
                const spanInfo = activeRowSpans[gridColIndex];
                docxCells.push(new TableCell({
                    verticalMerge: VerticalMergeType.CONTINUE,
                    columnSpan: spanInfo.colSpan, 
                    children: [new Paragraph({})], // FIX: Must have at least one paragraph
                    borders: {
                        top: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                        bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                        left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                        right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                    },
                    margins: {
                         top: convertMillimetersToTwip(1.5),
                        bottom: convertMillimetersToTwip(1.5),
                        left: convertMillimetersToTwip(1.5),
                        right: convertMillimetersToTwip(1.5),
                    }
                }));
                
                activeRowSpans[gridColIndex].remaining--;
                gridColIndex += spanInfo.colSpan;
                continue;
            }
            
            if (cellIndex >= cells.length) break; 
            
            const cell = cells[cellIndex];
            const rowspan = parseInt(cell.getAttribute('rowspan') || '1');
            const colspan = parseInt(cell.getAttribute('colspan') || '1');
            const text = cell.textContent || "";
            const isHeader = cell.tagName.toLowerCase() === 'th' || rowIndex === 0 || cell.style.fontWeight === 'bold';
            
            docxCells.push(new TableCell({
                verticalMerge: rowspan > 1 ? VerticalMergeType.RESTART : undefined,
                columnSpan: colspan,
                children: [
                    new Paragraph({
                        alignment: isHeader ? AlignmentType.CENTER : AlignmentType.LEFT,
                         children: [
                            new TextRun({
                                text: text.trim(),
                                font: FONT_OPTS,
                                size: fontSize, // Uniform smaller font
                                bold: isHeader 
                            })
                        ]
                    })
                ],
                margins: {
                    top: convertMillimetersToTwip(1.5),
                    bottom: convertMillimetersToTwip(1.5),
                    left: convertMillimetersToTwip(1.5),
                    right: convertMillimetersToTwip(1.5),
                },
                verticalAlign: VerticalAlign.CENTER,
                borders: {
                    top: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                    bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                    left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                    right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                }
            }));
            
            if (rowspan > 1) {
                // Record rowspan starting at this grid index
                activeRowSpans[gridColIndex] = { remaining: rowspan - 1, colSpan: colspan };
            }
            
            cellIndex++;
            gridColIndex += colspan;
        }
        
        return new TableRow({ children: docxCells });
    });

    return new Table({
        rows: docxRows,
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.AUTOFIT
    });
}

// --- Helper: Convert Markdown Table to Docx Table ---
const createTableFromMarkdown = (text: string, size: number) => {
    const lines = text.trim().split('\n');
    const validLines = lines.filter(line => !/^[\s|:-]+$/.test(line) && line.includes('|'));

    const rows = validLines.map((line, rowIndex) => {
        const cells = line.split('|').map(c => c.trim());
        if (line.trim().startsWith('|') && cells.length > 0 && cells[0] === '') cells.shift();
        if (line.trim().endsWith('|') && cells.length > 0 && cells[cells.length - 1] === '') cells.pop();

        const isHeader = rowIndex === 0;

        return new TableRow({
            children: cells.map(cellText => {
                return new TableCell({
                    verticalAlign: VerticalAlign.CENTER,
                    margins: {
                        top: convertMillimetersToTwip(1.5),
                        bottom: convertMillimetersToTwip(1.5),
                        left: convertMillimetersToTwip(1.5),
                        right: convertMillimetersToTwip(1.5),
                    },
                    borders: {
                        top: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                        bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                        left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                        right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
                    },
                    children: [
                        new Paragraph({
                            alignment: isHeader ? AlignmentType.CENTER : AlignmentType.LEFT,
                            spacing: { before: 60, after: 60 },
                            children: [
                                new TextRun({
                                    text: cellText,
                                    font: FONT_OPTS,
                                    size: size,
                                    bold: isHeader
                                })
                            ]
                        })
                    ]
                });
            })
        });
    });

    return new Table({
        layout: TableLayoutType.AUTOFIT,
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: rows
    });
};

const createContentElements = (content: string[], szContent: number, isPartyDoc: boolean): (Paragraph | Table)[] => {
    // Biến để theo dõi xem đã bắt đầu phần nội dung chính (body structure) chưa
    let hasStartedBody = false;

    return content.map((text, index, arr) => {
        let cleanText = text.trim();

        // FIX: Normalize bullets/dashes to standard hyphen "-"
        if (/^[\u2013\u2014\u2212•]\s/.test(cleanText)) {
            cleanText = cleanText.replace(/^[\u2013\u2014\u2212•]\s*/, "- ");
        }
        
        // 1. Check for HTML Table
        if (isHtmlTable(cleanText)) {
            hasStartedBody = true; // Bảng biểu thường thuộc phần nội dung
            return createTableFromHtml(cleanText, SZ_PT_11);
        }

        // 2. Check for Markdown Table
        if (isMarkdownTable(cleanText)) {
            hasStartedBody = true;
            return createTableFromMarkdown(cleanText, SZ_PT_11);
        }

        // 3. Normal Text Processing
        if (isPartyDoc) {
            const romanMatch = cleanText.match(/^([IVX]+)\s*[\.\-–]\s+(.*)/i);
            if (romanMatch) {
                cleanText = `${romanMatch[1].toUpperCase()}- ${romanMatch[2].toUpperCase()}`;
            }
            const letterMatch = cleanText.match(/^([a-z])\.\s+(.*)/);
            if (letterMatch) {
                cleanText = `${letterMatch[1]}) ${letterMatch[2]}`;
            }
        } else {
            const romanMatch = cleanText.match(/^([IVX]+)\s*(?:-|–|\.)\s+(.*)/i);
            if (romanMatch) {
                cleanText = `${romanMatch[1].toUpperCase()}. ${romanMatch[2]}`;
            }
        }

        const articleMatch = cleanText.match(/^(Điều\s+\d+\.)\s*(.*)/i);
        const isNumberedTitle = /^([IVX]+|\d+)(\.\d+)*[\.\-]\s+/i.test(cleanText) && cleanText.length < 110;
        const isStructuralLabel = /^(PHẦN|CHƯƠNG|MỤC|TIỂU MỤC)\s+([IVXLC0-9]+|MỘT|HAI|BA|BỐN|NĂM|SÁU|BẢY|TÁM|CHÍN|MƯỜI|\d+)/i.test(cleanText);
        const hasLowercase = /[a-zàáâãèéêìíòóôõùúýăđĩũơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/.test(cleanText);
        const isUppercaseTitle = !hasLowercase && cleanText.length > 0 && cleanText.length < 150 && !isStructuralLabel && !isNumberedTitle;
        const isDecisionTitle = /^(QUYẾT ĐỊNH|KẾ HOẠCH|PHƯƠNG ÁN|TỜ TRÌNH|BÁO CÁO|THÔNG BÁO):?$/i.test(cleanText);

        // Phát hiện xem dòng này có phải là dấu hiệu bắt đầu phần nội dung chính không
        const isBodyStartMarker = isStructuralLabel || isNumberedTitle || articleMatch || isDecisionTitle;
        
        if (isBodyStartMarker) {
            hasStartedBody = true;
        }

        // --- XỬ LÝ CÁC THÀNH PHẦN ---

        if (isStructuralLabel || isUppercaseTitle || isDecisionTitle) {
            return new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { line: 276, before: 240, after: 240 },
                children: [
                    new TextRun({
                        text: cleanText, 
                        font: FONT_OPTS,
                        size: szContent,
                        bold: true,
                    }),
                ],
            });
        }

        if (articleMatch) {
            return new Paragraph({
                alignment: AlignmentType.JUSTIFIED,
                indent: { firstLine: convertMillimetersToTwip(12.7) },
                spacing: { line: 276, before: 120, after: 120 },
                children: [
                    new TextRun({ text: articleMatch[1], font: FONT_OPTS, size: szContent, bold: true }),
                    new TextRun({ text: " " + articleMatch[2], font: FONT_OPTS, size: szContent, bold: false }),
                ],
            });
        }

        if (isNumberedTitle) {
            return new Paragraph({
                alignment: AlignmentType.JUSTIFIED, 
                indent: { firstLine: convertMillimetersToTwip(12.7) },
                spacing: { line: 276, before: 120, after: 120 },
                children: [
                    new TextRun({ text: cleanText, font: FONT_OPTS, size: szContent, bold: true }),
                ],
            });
        }

        // Logic xử lý Phần Căn cứ / Dẫn nhập (Preamble/Bases)
        // Điều kiện: Chưa bắt đầu phần nội dung chính (I, 1, Điều...) VÀ không phải là tiêu đề in hoa
        const isPreamble = !hasStartedBody && !isPartyDoc; // Party Doc thường không in nghiêng phần này theo cách NĐ30

        if (isPreamble) {
            // Xóa dấu câu thừa ở cuối (.,;)
            cleanText = cleanText.replace(/[.,;]+$/, "");

            // Kiểm tra dòng tiếp theo có phải cũng là preamble không để quyết định dấu chấm hay chấm phẩy
            let nextLineIsPreamble = false;
            if (index + 1 < arr.length) {
                const nextText = arr[index + 1].trim();
                
                // Kiểm tra sơ bộ dòng sau
                const nextIsStruct = /^(PHẦN|CHƯƠNG|MỤC|TIỂU MỤC|Điều|[IVX]+|\d+)(\s|\.)/i.test(nextText) || /^(QUYẾT ĐỊNH|KẾ HOẠCH):?$/i.test(nextText);
                const nextIsUpper = !/[a-z]/.test(nextText) && nextText.length > 5;
                
                if (!nextIsStruct && !nextIsUpper) {
                    nextLineIsPreamble = true;
                }
            }

            const suffix = nextLineIsPreamble ? ";" : ".";

            return new Paragraph({
                alignment: AlignmentType.JUSTIFIED,
                indent: { firstLine: convertMillimetersToTwip(12.7) },
                spacing: { line: 276, before: 120, after: 120 },
                children: [
                    new TextRun({ 
                        text: cleanText + suffix, 
                        font: FONT_OPTS, 
                        size: SZ_PT_14, // Cỡ 14 theo yêu cầu
                        italics: false   // Tắt in nghiêng theo yêu cầu
                    }),
                ],
            });
        }

        return new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          indent: { firstLine: convertMillimetersToTwip(12.7) },
          spacing: { line: 276, before: 120, after: 120 },
          children: [
            new TextRun({ text: cleanText, font: FONT_OPTS, size: szContent }),
          ],
        });
    });
};

export const generateRawDoc = async (data: ParsedDocData): Promise<Blob> => {
    const elements: (Paragraph | Table)[] = [];

    // Title
    if (data.title) {
        elements.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 120 },
            children: [
                new TextRun({
                    text: data.title.toUpperCase(),
                    font: FONT_OPTS,
                    size: SZ_PT_14,
                    bold: true,
                }),
            ],
        }));
    }

    // Abstract
    if (data.abstract) {
        elements.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 240 },
            children: [
                new TextRun({
                    text: data.abstract,
                    font: FONT_OPTS,
                    size: SZ_PT_13,
                    italics: true,
                }),
            ],
        }));
    }

    // Content
    const contentElements = createContentElements(data.content, SZ_PT_13, false);
    elements.push(...contentElements);

    // Appendices
    if (data.appendices && data.appendices.length > 0) {
        data.appendices.forEach((app) => {
            elements.push(new Paragraph({
                children: [new PageBreak()]
            }));
            elements.push(new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 240, after: 240 },
                children: [
                    new TextRun({
                        text: app.title.toUpperCase(),
                        font: FONT_OPTS,
                        size: SZ_PT_14,
                        bold: true
                    })
                ]
            }));
            const appContent = createContentElements(app.content, SZ_PT_13, false);
            elements.push(...appContent);
        });
    }

    const doc = new Document({
        sections: [{
            properties: {
                page: {
                    margin: {
                        top: MARGIN_TOP,
                        right: MARGIN_RIGHT,
                        bottom: MARGIN_BOTTOM,
                        left: MARGIN_LEFT,
                    },
                },
            },
            children: elements,
        }],
    });

    return await Packer.toBlob(doc);
};

export const generateDecree30Doc = async (data: ParsedDocData, options: DocGenOptions = {}): Promise<Blob> => {
  const { lineStyle = "single", mottoSpacing = 1, abstractSpacing = 1, standard = 'decree30' } = options;

  const isPartyDoc = standard === 'party36';
  const isOfficialLetter = !data.title || data.title.trim() === "";

  // Sizes based on Guidelines
  const szGoverning = isPartyDoc ? SZ_PT_14 : SZ_PT_12; 
  const szAgency = isPartyDoc ? SZ_PT_14 : SZ_PT_12; 
  const szDocNum = isPartyDoc ? SZ_PT_14 : SZ_PT_13;
  const szDate = isPartyDoc ? SZ_PT_14 : SZ_PT_13;
  const szMotto = isPartyDoc ? SZ_PT_15 : SZ_PT_12;
  const szSubMotto = SZ_PT_13;
  
  let szAbstract = SZ_PT_12;
  let isAbstractBold = false;
  let isAbstractItalic = false;

  if (isPartyDoc) {
      if (isOfficialLetter) {
          // Công văn: Cỡ 12, nghiêng (theo HD36)
          szAbstract = SZ_PT_12;
          isAbstractItalic = true; 
      } else {
          // Văn bản có tên loại: Cỡ 14, Đậm (theo HD36 & yêu cầu người dùng)
          szAbstract = SZ_PT_14;
          isAbstractBold = true; 
          isAbstractItalic = false;
      }
  } else {
      // NĐ 30: Cỡ 14, Đậm (Theo yêu cầu của người dùng)
      // Mặc định NĐ30 là 12-13, nhưng user yêu cầu 14.
      szAbstract = SZ_PT_14;
      isAbstractBold = true; 
  }

  const szContent = isPartyDoc ? SZ_PT_14 : SZ_PT_14;
  const szSignerTitle = isPartyDoc ? SZ_PT_14 : SZ_PT_14;
  const szSignerName = isPartyDoc ? SZ_PT_14 : SZ_PT_14;
  
  // Nơi nhận: Từ "Nơi nhận"
  const szRecipientLabel = isPartyDoc ? SZ_PT_14 : SZ_PT_12; // Party: 14; Admin: 12
  const isRecipientLabelUnderline = isPartyDoc;
  const isRecipientLabelBold = !isPartyDoc;
  const isRecipientLabelItalic = !isPartyDoc;
  
  // Nơi nhận: Nội dung danh sách
  const szRecipientText = isPartyDoc ? SZ_PT_12 : SZ_PT_11; // Party: 12; Admin: 11

  let borderStyle: any = BorderStyle.SINGLE;
  let borderSize = 6; 

  if (lineStyle === "double") {
      borderStyle = BorderStyle.DOUBLE;
      borderSize = 6; 
  } else if (lineStyle === "thick") {
      borderStyle = BorderStyle.SINGLE;
      borderSize = 12; 
  }

  const borderConfig = {
      color: "000000",
      space: 1,
      style: borderStyle,
      size: borderSize
  };

  const createAbstractLine = (widthTwip: number, spacingBefore: number = 0, style: any = BorderStyle.SINGLE, size: number = 6) => {
    return new Paragraph({
        text: "",
        border: { 
            bottom: {
                color: "000000",
                space: 1,
                style: style,
                size: size 
            }
        },
        indent: { left: widthTwip, right: widthTwip },
        spacing: { before: spacingBefore, after: 360 } 
    });
  };
  
  // --- HEADER LOGIC ---
  let headerLeftCellChildren: (Paragraph | Table)[] = [];
  let headerRightCellChildren: (Paragraph | Table)[] = [];

  if (isPartyDoc) {
      let rawDocNum = data.docNumber || "Số ...-CV/TU";
      const contentNum = rawDocNum.replace(/^(Số|So)[:\s]*/i, "").trim();
      const cleanDocNumber = `Số ${contentNum}`;

      const mottoText = data.motto || "ĐẢNG CỘNG SẢN VIỆT NAM";

      headerLeftCellChildren = [
          ...(data.governingAgency ? [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { line: 240, before: 0, after: 0 },
                children: createMultiLineTextRuns(
                    abbreviateAgencyName(data.governingAgency), 
                    FONT_OPTS, 
                    szGoverning, 
                    false 
                ),
              })
          ] : []),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { line: 240, before: 0, after: 0 }, 
            children: createMultiLineTextRuns(
                abbreviateAgencyName(data.agencyName ? data.agencyName : "TÊN CƠ QUAN"),
                FONT_OPTS,
                szAgency, 
                true
            ),
          }),
          new Paragraph({
             alignment: AlignmentType.CENTER,
             spacing: { before: 0, after: 0, line: 240 },
             children: [
                 new TextRun({
                     text: "*",
                     font: FONT_OPTS,
                     size: szAgency, 
                     bold: true,
                 })
             ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: cleanDocNumber,
                font: FONT_OPTS,
                size: szDocNum, 
              }),
            ],
          }),
      ];

      if (isOfficialLetter && data.abstract) {
          headerLeftCellChildren.push(
             new Paragraph({
                alignment: AlignmentType.JUSTIFIED,
                spacing: { before: 120, after: 0 },
                indent: { left: convertMillimetersToTwip(4), right: convertMillimetersToTwip(4) }, 
                children: [
                    new TextRun({
                        text: data.abstract,
                        font: FONT_OPTS,
                        size: SZ_PT_12, 
                        italics: true
                    })
                ]
             })
          );
      }

      const mottoTable = new Table({
          alignment: AlignmentType.CENTER,
          width: { size: 0, type: WidthType.AUTO },
          borders: {
              top: { style: BorderStyle.NONE },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
              bottom: { style: BorderStyle.NONE },
              insideVertical: { style: BorderStyle.NONE },
              insideHorizontal: { style: BorderStyle.NONE },
          },
          rows: [
              new TableRow({
                  children: [
                      new TableCell({
                          borders: {
                              bottom: { style: BorderStyle.SINGLE, size: 8, color: "000000" }, 
                              top: { style: BorderStyle.NONE },
                              left: { style: BorderStyle.NONE },
                              right: { style: BorderStyle.NONE },
                          },
                          margins: { top: 0, bottom: 0, left: 0, right: 0 },
                          children: [
                              new Paragraph({
                                  alignment: AlignmentType.CENTER,
                                  spacing: { before: 0, after: 0 },
                                  children: [
                                      new TextRun({
                                          text: mottoText,
                                          font: FONT_OPTS,
                                          size: szMotto,
                                          bold: true,
                                      })
                                  ]
                              })
                          ]
                      })
                  ]
              })
          ]
      });

      headerRightCellChildren = [
          mottoTable,
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 0 },
            children: [
              new TextRun({
                text: data.dateLocation || "..., ngày ... tháng ... năm ...",
                font: FONT_OPTS,
                size: szDate, 
                italics: true,
              }),
            ],
          }),
      ];

  } else {
      const mottoText = data.motto || "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM";
      const subMottoText = data.subMotto || "Độc lập - Tự do - Hạnh phúc";

      let rawDocNum = data.docNumber || "Số: .../...";

      const contentNum = rawDocNum.replace(/^(Số|So)[:\s]*/i, "").trim();
      const cleanDocNumber = `Số: ${contentNum}`;

      headerLeftCellChildren = [
          ...(data.governingAgency ? [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { line: 240, before: 0, after: 0 },
                children: createMultiLineTextRuns(
                    abbreviateAgencyName(data.governingAgency), 
                    FONT_OPTS, 
                    szGoverning,
                    false
                ),
              })
          ] : []),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { line: 240, before: 0, after: 0 }, 
            children: createMultiLineTextRuns(
                abbreviateAgencyName(data.agencyName ? data.agencyName : "TÊN CƠ QUAN"),
                FONT_OPTS,
                szAgency,
                true
            ),
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            border: { bottom: borderConfig },
            indent: { left: convertMillimetersToTwip(25), right: convertMillimetersToTwip(25) },
            spacing: { before: 0, after: 100, line: 20 },
            children: [ new TextRun({ text: " ", size: 1, font: FONT_OPTS }) ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: cleanDocNumber,
                font: FONT_OPTS,
                size: szDocNum, 
              }),
            ],
          }),
      ];

      headerRightCellChildren = [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { line: 240, before: 0, after: 0 },
            children: [
              new TextRun({
                text: mottoText,
                font: FONT_OPTS,
                size: szMotto,
                bold: true,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { line: 240, before: 0, after: Math.max(0, mottoSpacing * 20) }, 
            children: [
              new TextRun({
                text: subMottoText,
                font: FONT_OPTS,
                size: szSubMotto,
                bold: true,
              }),
            ],
          }),
          new Paragraph({
            text: "",
            border: { bottom: borderConfig },
            // CHANGED: Explicitly set 19mm indent for left and right to match text length "Độc lập - Tự do - Hạnh phúc"
            indent: { left: convertMillimetersToTwip(19), right: convertMillimetersToTwip(19) },
            spacing: { before: 0, after: 240, line: 20 }, 
            children: [ new TextRun({ text: " ", size: 1, font: FONT_OPTS }) ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0 }, 
            children: [
                new TextRun({
                    text: data.dateLocation || "..., ngày ... tháng ... năm ...",
                    font: FONT_OPTS,
                    size: szDate, 
                    italics: true,
                }),
            ],
          }),
      ];
  }

  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.NONE },
      left: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE },
      insideVertical: { style: BorderStyle.NONE },
      insideHorizontal: { style: BorderStyle.NONE },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.TOP,
            borders: {
                top: { style: BorderStyle.NONE },
                bottom: { style: BorderStyle.NONE },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE },
            },
            children: headerLeftCellChildren,
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.TOP,
             borders: {
                top: { style: BorderStyle.NONE },
                bottom: { style: BorderStyle.NONE },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE },
            },
            children: headerRightCellChildren,
          }),
        ],
      }),
    ],
  });

  const bodyElements: (Paragraph | Table)[] = [];
  bodyElements.push(headerTable);

  // Title
  if (data.title) {
    bodyElements.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 240, after: 120 },
        children: [
            new TextRun({
                text: data.title.toUpperCase(),
                font: FONT_OPTS,
                size: isPartyDoc ? SZ_PT_15 : SZ_PT_14,
                bold: true,
            }),
        ],
    }));
  }

  // Abstract
  if (data.abstract && !(isPartyDoc && isOfficialLetter)) {
    bodyElements.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 60 },
        children: [
            new TextRun({
                text: data.abstract,
                font: FONT_OPTS,
                size: szAbstract,
                bold: isAbstractBold,
                italics: isAbstractItalic,
            }),
        ],
    }));
    
    // Line under abstract
    if (isPartyDoc) {
         bodyElements.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: abstractSpacing * 20, after: 240 },
            children: [
                new TextRun({
                    text: "- - - - -", // Party Doc specific separator
                    font: FONT_OPTS,
                    size: SZ_PT_18, // Size 18
                    bold: true
                }),
            ],
         }));
    } else {
        // Decree 30: Solid line centered, length roughly 1/3 of text but implementation varies.
        // We use a predefined visual approximation.
        bodyElements.push(createAbstractLine(convertMillimetersToTwip(65), abstractSpacing * 20));
    }
  }

  // Content
  const contentParagraphs = createContentElements(data.content, szContent, isPartyDoc);
  bodyElements.push(...contentParagraphs);

  // Signer / Recipient Footer
  const recipientLines = data.recipient ? data.recipient.split(/[;,]/).map(x => x.trim()).filter(x => x) : ["Như trên"];
  
  const recipientParagraphs = [
      new Paragraph({
          children: [
              new TextRun({
                  text: "Nơi nhận:",
                  font: FONT_OPTS,
                  size: szRecipientLabel,
                  bold: !isPartyDoc,
                  italics: !isPartyDoc,
                  underline: isPartyDoc ? { type: UnderlineType.SINGLE } : undefined
              })
          ]
      }),
      ...recipientLines.map(r => new Paragraph({
          spacing: { line: 240 },
          children: [
              new TextRun({
                  text: `- ${r.replace(/^[-–•*+]\s*/, "")}${isPartyDoc ? ',' : ';'}`,
                  font: FONT_OPTS,
                  size: szRecipientText
              })
          ]
      })),
      new Paragraph({
          spacing: { line: 240 },
          children: [
              new TextRun({
                  text: "- Lưu: VT, ... .",
                  font: FONT_OPTS,
                  size: szRecipientText
              })
          ]
      })
  ];

  const signerParagraphs = [
      new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
              new TextRun({
                  text: (data.signerTitle || "THỦ TRƯỞNG ĐƠN VỊ").toUpperCase(),
                  font: FONT_OPTS,
                  size: szSignerTitle,
                  bold: !isPartyDoc // Party doc: normal
              })
          ]
      }),
      new Paragraph({
          spacing: { before: 800, after: 0 }, // Space for signature
          alignment: AlignmentType.CENTER,
          children: [
              new TextRun({
                  text: data.signerName,
                  font: FONT_OPTS,
                  size: szSignerName,
                  bold: true
              })
          ]
      })
  ];

  const footerTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
          top: { style: BorderStyle.NONE },
          bottom: { style: BorderStyle.NONE },
          left: { style: BorderStyle.NONE },
          right: { style: BorderStyle.NONE },
          insideVertical: { style: BorderStyle.NONE },
          insideHorizontal: { style: BorderStyle.NONE },
      },
      rows: [
          new TableRow({
              children: [
                  new TableCell({
                      width: { size: 40, type: WidthType.PERCENTAGE },
                      verticalAlign: VerticalAlign.TOP,
                      borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
                      children: recipientParagraphs,
                  }),
                  new TableCell({
                      width: { size: 60, type: WidthType.PERCENTAGE },
                      verticalAlign: VerticalAlign.TOP,
                      borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
                      children: signerParagraphs,
                  })
              ]
          })
      ]
  });

  bodyElements.push(new Paragraph({ spacing: { before: 480 } })); // Spacer
  bodyElements.push(footerTable);

  // Appendices (if any)
  if (data.appendices && data.appendices.length > 0) {
    data.appendices.forEach((app) => {
        bodyElements.push(new Paragraph({ children: [new PageBreak()] }));
        bodyElements.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 240 },
            children: [
                new TextRun({
                    text: app.title.toUpperCase(),
                    font: FONT_OPTS,
                    size: SZ_PT_14,
                    bold: true
                })
            ]
        }));
        const appContent = createContentElements(app.content, SZ_PT_13, false);
        bodyElements.push(...appContent);
    });
  }

  const doc = new Document({
      sections: [{
          properties: {
              page: {
                  margin: {
                      top: MARGIN_TOP,
                      right: MARGIN_RIGHT,
                      bottom: MARGIN_BOTTOM,
                      left: MARGIN_LEFT,
                  },
              },
          },
          children: bodyElements,
      }],
  });

  return await Packer.toBlob(doc);
};
