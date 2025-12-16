import React from 'react';
import { ParsedDocData, DocStandard } from '../types';

interface DocumentPreviewProps {
  data: ParsedDocData;
  lineStyle?: "single" | "double" | "thick";
  mottoSpacing?: number;
  abstractSpacing?: number;
  standard: DocStandard;
}

const DocumentPreview: React.FC<DocumentPreviewProps> = ({ 
    data, 
    lineStyle = "single", 
    mottoSpacing = 1,
    abstractSpacing = 1,
    standard
}) => {
  
  const isPartyDoc = standard === 'party36';
  const isOfficialLetter = !data.title || data.title.trim() === "";

  // Hàm xác định style cho đường kẻ CSS (cho các phần khác)
  const getLineCssStyle = (): React.CSSProperties => {
    switch (lineStyle) {
      case "double":
        return { borderBottomStyle: "double", borderBottomWidth: "3px", borderColor: "#000" };
      case "thick":
        return { borderBottomStyle: "solid", borderBottomWidth: "2px", borderColor: "#000" };
      default:
        return { borderBottomStyle: "solid", borderBottomWidth: "1px", borderColor: "#000" };
    }
  };

  const lineCss = getLineCssStyle();

  const fixVietnameseTypos = (text: string) => {
    if (!text) return "";
    let refined = text;
    return refined;
  };

  const abbreviateAgencyName = (text: string) => {
    if (!text) return "";
    let processed = fixVietnameseTypos(text).toUpperCase();
    processed = processed.replace(/ỦY\s+BAN\s+NHÂN\s+DÂN/g, "UBND");
    processed = processed.replace(/HỘI\s+ĐỒNG\s+NHÂN\s+DÂN/g, "HĐND");
    return processed;
  };

  // Helper to check if a string looks like a Markdown table
  const isMarkdownTable = (text: string): boolean => {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return false;
    if (!lines[0].includes('|')) return false;
    if (!/^[\s|:-]+$/.test(lines[1])) return false;
    return true;
  };

  // Helper: Check if string is an HTML Table
  const isHtmlTable = (text: string): boolean => {
      const clean = text.trim();
      return clean.toLowerCase().startsWith("<table") && clean.toLowerCase().endsWith("</table>");
  };

  // Helper to render Markdown Table
  const renderMarkdownTable = (markdown: string, index: number) => {
    const lines = markdown.trim().split('\n');
    const validLines = lines.filter(line => !/^[\s|:-]+$/.test(line) && line.includes('|'));

    return (
      <div key={index} className="w-full overflow-x-auto mb-4 mt-4">
        <table className="w-full table-auto border-collapse border border-black text-[11pt]">
          <tbody>
            {validLines.map((line, rowIndex) => {
               const cells = line.split('|').map(c => c.trim());
               if (line.trim().startsWith('|') && cells.length > 0 && cells[0] === '') cells.shift();
               if (line.trim().endsWith('|') && cells.length > 0 && cells[cells.length - 1] === '') cells.pop();
               
               const isHeader = rowIndex === 0;
               
               return (
                 <tr key={rowIndex}>
                   {cells.map((cell, cellIndex) => (
                     <td 
                        key={cellIndex} 
                        className={`border border-black p-2 align-top ${isHeader ? 'font-bold text-center bg-gray-50' : 'text-left'}`}
                     >
                       {cell}
                     </td>
                   ))}
                 </tr>
               );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  // Helper to render HTML Table
  const renderHtmlTable = (html: string, index: number) => {
      return (
          <div key={index} className="w-full overflow-x-auto mb-4 mt-4 html-table-container">
             <style>{`
                .html-table-container table {
                    width: 100%;
                    border-collapse: collapse;
                    font-size: 11pt; /* Uniform small font size */
                }
                .html-table-container th, .html-table-container td {
                    border: 1px solid black;
                    padding: 4px 8px;
                    vertical-align: top;
                }
                .html-table-container th {
                    text-align: center;
                    font-weight: bold;
                    background-color: #f9fafb;
                }
             `}</style>
             <div dangerouslySetInnerHTML={{ __html: html }} />
          </div>
      );
  };

  const getParagraphStyle = (text: string) => {
    const cleanText = text.trim();
    if (/^(Điều\s+\d+\.)/i.test(cleanText)) return "text-justify indent-[1.27cm] mb-2 leading-relaxed";
    // Logic fallback, though covered by main loop
    if (/^(Căn cứ|Theo|Xét|Thực hiện|Tại)\s/i.test(cleanText)) return "text-justify indent-[1.27cm] mb-2 leading-normal"; // Removed italic class
    
    // Party Doc Heading Styles logic
    const isUppercaseTitle = /^[A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝĂĐĨŨƠƯẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼẾỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸ\s\d\W]+$/.test(cleanText) && cleanText.length > 5 && cleanText.length < 150;
    if (isUppercaseTitle) return "text-center font-bold mt-4 mb-4 leading-snug uppercase";

    return "text-justify indent-[1.27cm] mb-2 leading-relaxed";
  };

  const recipientList = data.recipient 
    ? data.recipient.split(/[;,]/).map(r => r.trim()).filter(r => r) 
    : ["Như trên"];

  // Render Header for Party (Guide 36)
  const renderParty36Header = () => {
      let cleanDocNumber = data.docNumber || "";
      if (!cleanDocNumber.startsWith("Số")) cleanDocNumber = "Số " + cleanDocNumber;

      const governing = data.governingAgency ? abbreviateAgencyName(data.governingAgency) : "";
      const agency = abbreviateAgencyName(data.agencyName);
      const motto = data.motto || "ĐẢNG CỘNG SẢN VIỆT NAM";

      return (
        <div className="grid grid-cols-2 gap-4 mb-8 items-start">
            {/* Left Column: Agency & Doc Number */}
            <div className="text-center relative flex flex-col items-center">
                {governing && (
                    <p className="uppercase text-[14pt] mb-1 font-normal whitespace-pre-line leading-snug">{governing}</p>
                )}
                
                <div className="flex flex-col items-center">
                    <p className="uppercase font-bold text-[14pt] mb-0 whitespace-pre-line leading-snug">{agency}</p>
                    <p className="font-bold text-[14pt] leading-none mt-1">*</p>
                </div>
                
                <p className="text-[14pt] mt-1 leading-snug">{cleanDocNumber}</p>

                {isOfficialLetter && data.abstract && (
                    <p className="text-[12pt] italic mt-2 leading-snug px-4 text-justify">
                        {data.abstract}
                    </p>
                )}
            </div>
            
            {/* Right Column: Party Motto */}
            <div className="text-center relative">
                <div className="flex flex-col items-center">
                    {/* Party Name: Uppercase, Bold, Size 15pt. */}
                    <div className="inline-flex flex-col justify-center items-center">
                        <p className="font-bold text-[15pt] mb-0 leading-snug uppercase whitespace-nowrap">
                            {motto}
                        </p>
                        {/* Line under Party Motto: 1pt solid black, exact width of text */}
                        <div 
                            className="w-full mt-[1px]" 
                            style={{ borderBottom: "1pt solid black" }}
                        ></div>
                    </div>
                    
                    <p className="italic text-[14pt] mt-2 leading-snug">{data.dateLocation}</p>
                </div>
            </div>
        </div>
      );
  };

  const renderDecree30Header = () => {
      let rawDocNum = data.docNumber || "";
      
      return (
          <div className="grid grid-cols-2 gap-4 mb-8 items-start">
             <div className="text-center relative flex flex-col items-center">
              {data.governingAgency && (
                <p className="uppercase text-[12pt] mb-1 font-normal whitespace-pre-line leading-snug">{abbreviateAgencyName(data.governingAgency)}</p>
              )}
              <div className="inline-block text-center max-w-full">
                  <p className="uppercase font-bold text-[12pt] mb-0 whitespace-pre-line leading-snug">{abbreviateAgencyName(data.agencyName)}</p>
                  <div className="w-1/3 mx-auto mt-0 mb-2 opacity-100" style={lineCss}></div>
              </div>
              <p className="text-[13pt] mt-1 leading-snug">{rawDocNum}</p>
            </div>
            <div className="text-center relative">
              <div className="flex flex-col items-center">
                <p className="font-bold text-[12pt] mb-1 leading-snug">{data.motto || "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM"}</p>
                {/* Updated SubMotto Rendering to shrink fit text width */}
                <div className="inline-flex flex-col items-center">
                    <p className="font-bold text-[13pt] leading-snug whitespace-nowrap mb-0">
                        {data.subMotto || "Độc lập - Tự do - Hạnh phúc"}
                    </p>
                    <div 
                        className="w-full mt-0 mb-4 opacity-100" 
                        style={lineCss}
                    ></div>
                </div>
              </div>
              <p className="italic text-[13pt] leading-snug">{data.dateLocation}</p>
            </div>
          </div>
      );
  }

  // State tracker for preview loop
  let hasStartedBody = false;

  return (
    <div className="mt-8 bg-gray-200 p-4 rounded-lg overflow-auto max-h-[850px] border border-gray-300">
      <div 
        className="bg-white shadow-xl mx-auto box-border pt-[20mm] pb-[20mm] pl-[30mm] pr-[15mm] w-[210mm] min-h-[297mm] text-black flex flex-col justify-between" 
        style={{ 
          fontFamily: '"Times New Roman", Times, serif', 
          lineHeight: '1.5',
        }}
      >
        <div>
          {isPartyDoc ? renderParty36Header() : renderDecree30Header()}

          <div className="text-center mb-6 mt-4">
            {data.title && (
                <p className={`uppercase font-bold ${isPartyDoc ? 'text-[15pt]' : 'text-[14pt]'} leading-tight tracking-wide mb-0`}>
                    {data.title}
                </p>
            )}
            
            {data.abstract && !(isPartyDoc && isOfficialLetter) && (
              <div className="inline-block max-w-full w-full">
                <p className={`text-[14pt] font-bold leading-snug mb-[1pt]`}>
                    {data.abstract}
                </p>
                {/* Abstract Separator Logic */}
                {isPartyDoc ? (
                    // Party Doc: 5 specific dashes, bold, centered text, size 18pt
                    <div 
                        className="text-center font-bold text-[18pt] leading-none mb-4" 
                        style={{ marginTop: `${abstractSpacing}pt` }}
                    >
                        - - - - -
                    </div>
                ) : (
                    // Decree 30: Solid single line
                    <div 
                        className="w-1/3 mx-auto mb-6 transition-all duration-200" 
                        style={{ 
                            borderBottomStyle: "solid",
                            borderBottomWidth: "1px", 
                            borderColor: "#000",
                            marginTop: `${abstractSpacing}pt`
                        }}
                    ></div>
                )}
              </div>
            )}
          </div>

          <div className={`${isPartyDoc ? 'text-[14pt]' : 'text-[13pt]'}`}>
            {data.content.map((text, idx, arr) => {
               let cleanText = text.trim();

               // FIX: Normalize leading bullets/dashes to standard hyphen "-"
               if (/^[\u2013\u2014\u2212•]\s/.test(cleanText)) {
                   cleanText = cleanText.replace(/^[\u2013\u2014\u2212•]\s*/, "- ");
               }

               if (isHtmlTable(cleanText)) {
                   hasStartedBody = true;
                   return renderHtmlTable(cleanText, idx);
               }

               if (isMarkdownTable(cleanText)) {
                   hasStartedBody = true;
                   return renderMarkdownTable(cleanText, idx);
               }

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

               if (isStructuralLabel || isNumberedTitle || articleMatch || isDecisionTitle) {
                   hasStartedBody = true;
               }

               if (articleMatch) {
                    return (
                        <p key={idx} className="text-justify indent-[1.27cm] mb-2 leading-relaxed">
                            <span className="font-bold">{articleMatch?.[1]}</span>
                            <span> {articleMatch?.[2]}</span>
                        </p>
                    );
               }

               if (isPartyDoc && /^([IVX]+)-\s+/i.test(cleanText)) {
                   return (
                       <p key={idx} className="text-justify indent-[1.27cm] mb-2 leading-relaxed font-bold">
                           {cleanText}
                       </p>
                   );
               }

               // Logic xử lý 'Căn cứ/Dẫn nhập' cho preview (bất kể từ khóa, miễn là chưa vào body)
               if (!hasStartedBody && !isPartyDoc && !isUppercaseTitle) {
                   cleanText = cleanText.replace(/[.,;]+$/, "");
                   
                   let nextLineIsPreamble = false;
                   if (idx + 1 < arr.length) {
                       const nextText = arr[idx + 1].trim();
                       const nextIsStruct = /^(PHẦN|CHƯƠNG|MỤC|TIỂU MỤC|Điều|[IVX]+|\d+)(\s|\.)/i.test(nextText) || /^(QUYẾT ĐỊNH|KẾ HOẠCH):?$/i.test(nextText);
                       const nextIsUpper = !/[a-z]/.test(nextText) && nextText.length > 5;
                       
                       if (!nextIsStruct && !nextIsUpper) {
                           nextLineIsPreamble = true;
                       }
                   }
                   const suffix = nextLineIsPreamble ? ";" : ".";
                   
                   return (
                       <p key={idx} className="text-justify indent-[1.27cm] mb-2 leading-normal text-[14pt]">
                           {cleanText}{suffix}
                       </p>
                   );
               }

               return (
                <p key={idx} className={getParagraphStyle(cleanText)}>{cleanText}</p>
               );
            })}
          </div>
        </div>
        
        {/* APPENDICES PREVIEW */}
        {data.appendices && data.appendices.length > 0 && (
            <div className="mt-8 pt-8 border-t-2 border-dashed border-gray-300">
                {data.appendices.map((app, idx) => (
                    <div key={idx} className="mb-8">
                        <p className="text-center font-bold text-[14pt] uppercase mb-4">{app.title}</p>
                        <div className={`${isPartyDoc ? 'text-[14pt]' : 'text-[13pt]'}`}>
                            {app.content.map((text, cIdx) => {
                                let cleanText = text.trim();
                                if (/^[\u2013\u2014\u2212•]\s/.test(cleanText)) {
                                    cleanText = cleanText.replace(/^[\u2013\u2014\u2212•]\s*/, "- ");
                                }
                                
                                if (isHtmlTable(cleanText)) {
                                    return renderHtmlTable(cleanText, 1000 + cIdx);
                                }
                                if (isMarkdownTable(cleanText)) {
                                    return renderMarkdownTable(cleanText, 1000 + cIdx);
                                }
                                return <p key={cIdx} className="text-justify mb-2">{cleanText}</p>;
                            })}
                        </div>
                    </div>
                ))}
            </div>
        )}

        <div className="grid grid-cols-2 gap-4 mt-4 items-start">
          <div className={`${isPartyDoc ? 'text-[12pt]' : 'text-[11pt]'}`}>
            <p className={`mb-1 leading-snug ${isPartyDoc ? 'font-normal underline text-[14pt]' : 'font-bold italic text-[12pt]'}`}>
                Nơi nhận:
            </p>
            <ul className={`list-none pl-0 leading-tight ${isPartyDoc ? 'text-[12pt]' : ''}`}>
              {recipientList.map((r, i) => {
                  const cleanR = r.replace(/^[-–•*+]\s*/, "").trim();
                  return (
                    <li key={i} className="mb-1 leading-snug">
                        - {cleanR}{isPartyDoc ? ',' : ';' }
                    </li>
                  );
              })}
              <li className="mb-1 leading-snug">- Lưu: VT, ... .</li>
            </ul>
          </div>
          <div className={`text-center ${isPartyDoc ? 'text-[14pt]' : 'text-[13pt]'}`}>
            <p className={`uppercase mb-8 leading-snug ${isPartyDoc ? 'font-normal' : 'font-bold'}`}>
              {data.signerTitle || "THỦ TRƯỞNG ĐƠN VỊ"}
            </p>
            <p className="font-bold mb-1 leading-snug">
              {data.signerName}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DocumentPreview;