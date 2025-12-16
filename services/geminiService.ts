import { GoogleGenAI, Type } from "@google/genai";
import { ParsedDocData, DocStandard } from "../types";

export type GeminiInput = 
  | { type: 'text'; content: string }
  | { type: 'file'; data: string; mimeType: string };

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Removed 'standard' parameter as AI will detect it
const parseDocWithGemini = async (input: GeminiInput, apiKey: string): Promise<ParsedDocData> => {
  if (!apiKey) {
    throw new Error("Vui lòng nhập Google Gemini API Key để tiếp tục.");
  }

  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = `
    Bạn là chuyên gia ngôn ngữ học và xử lý văn bản hành chính/Đảng tại Việt Nam.
    Nhiệm vụ:
    1. **NHẬN DIỆN LOẠI VĂN BẢN**: Dựa vào nội dung file (Quốc hiệu, Tên cơ quan, Số ký hiệu) để xác định là **Văn bản Đảng (party36)** hay **Văn bản Hành chính (decree30)**.
    2. **CHUẨN HÓA DỮ LIỆU**: Trích xuất và sửa lỗi thể thức dựa trên loại văn bản đã nhận diện.

    ### QUY TẮC NHẬN DIỆN (Logic ưu tiên):
    - **Là 'party36' (Văn bản Đảng) NẾU**:
        + Quốc hiệu là "ĐẢNG CỘNG SẢN VIỆT NAM".
        + Cơ quan ban hành chứa từ khóa: "TỈNH ỦY", "THÀNH ỦY", "HUYỆN ỦY", "QUẬN ỦY", "ĐẢNG ỦY", "CHI BỘ", "BAN CHẤP HÀNH", "BAN THƯỜNG VỤ".
        + Số ký hiệu có dạng: "Số xx-CT/TW", "xx-NQ/TU" (dùng dấu gạch ngang giữa số và viết tắt).
    - **Là 'decree30' (Văn bản Hành chính) NẾU**:
        + Quốc hiệu là "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM".
        + Cơ quan ban hành là: "ỦY BAN NHÂN DÂN", "HỘI ĐỒNG NHÂN DÂN", các "SỞ", "PHÒNG", "BỘ".
        + Số ký hiệu có dạng: "Số: xx/QĐ-UBND" (dùng dấu gạch chéo và dấu hai chấm).
    - Nếu không rõ ràng, mặc định là 'decree30'.

    ### QUY TẮC CHUẨN HÓA (Dựa trên loại đã nhận diện):

    #### 1. NẾU LÀ VĂN BẢN ĐẢNG ('party36'):
    - **Motto**: Bắt buộc là "ĐẢNG CỘNG SẢN VIỆT NAM".
    - **SubMotto**: Để trống ("").
    - **Số ký hiệu**: 
        + Cấu trúc: "Số <số lượng>-<viết tắt loại>/<viết tắt cơ quan>" (VD: "Số 05-CT/TU").
        + KHÔNG có dấu hai chấm (:) sau chữ Số.
    - **Trích yếu (Abstract)**:
        + Bắt buộc **viết thường** (Sentence case), chỉ viết hoa chữ cái đầu câu và danh từ riêng.
        + VD: "Về việc đại hội chi bộ" (Không viết hoa toàn bộ).

    #### 2. NẾU LÀ VĂN BẢN HÀNH CHÍNH ('decree30'):
    - **Motto**: "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM".
    - **SubMotto**: "Độc lập - Tự do - Hạnh phúc".
    - **Số ký hiệu**:
        + Cấu trúc: "Số: <số lượng>/<viết tắt loại>-<viết tắt cơ quan>" (VD: "Số: 12/KH-UBND").
        + Phải có dấu hai chấm (:) sau chữ Số.
    - **Trích yếu (Abstract)**:
        + Viết thường (Sentence case). Loại bỏ lỗi chính tả.

    ### NGUYÊN TẮC CHUNG:
    - **Nội dung (Content)**: Trích xuất ĐẦY ĐỦ, CHÍNH XÁC. Tuyệt đối KHÔNG TÓM TẮT. Giữ nguyên bảng biểu dưới dạng HTML Table.
    - **Header**: Tự động sửa lỗi sai trong file gốc (VD: sai quốc hiệu, sai dấu câu trong số ký hiệu) theo chuẩn đã nhận diện.
  `;

  let contentPart;
  if (input.type === 'text') {
    contentPart = { text: `Văn bản gốc cần xử lý:\n"${input.content.substring(0, 500000)}"` };
  } else {
    contentPart = { 
      inlineData: { 
        data: input.data, 
        mimeType: input.mimeType 
      } 
    };
  }

  // --- RETRY LOGIC FOR 429 ERRORS ---
  const MAX_RETRIES = 3;
  let retryCount = 0;
  let response;
  let lastError;

  while (retryCount <= MAX_RETRIES) {
    try {
      response = await ai.models.generateContent({
        model: "gemini-2.5-flash", 
        contents: {
            role: "user",
            parts: [
                { text: `Phân tích văn bản này. Tự động nhận diện xem đây là Văn bản Đảng hay Hành chính và chuẩn hóa dữ liệu JSON theo đúng thể thức đó.` },
                contentPart
            ]
        },
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              standard: { 
                  type: Type.STRING, 
                  enum: ["decree30", "party36"],
                  description: "Kết quả nhận diện: 'party36' (Đảng) hoặc 'decree30' (Hành chính)." 
              },
              governingAgency: { type: Type.STRING, description: "Tên cơ quan cấp trên." },
              agencyName: { type: Type.STRING, description: "Tên cơ quan ban hành." },
              docNumber: { type: Type.STRING, description: "Số ký hiệu chuẩn hóa theo loại văn bản." },
              motto: { type: Type.STRING, description: "Quốc hiệu." },
              subMotto: { type: Type.STRING, description: "Tiêu ngữ." },
              dateLocation: { type: Type.STRING, description: "Địa danh, ngày tháng." },
              title: { type: Type.STRING, description: "Tên loại văn bản (IN HOA)." },
              abstract: { type: Type.STRING, description: "Trích yếu nội dung (Viết thường)." },
              content: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "Nội dung chính từng đoạn. KHÔNG TÓM TẮT."
              },
              recipient: { type: Type.STRING, description: "Nơi nhận." },
              signerTitle: { type: Type.STRING, description: "Chức vụ người ký." },
              signerName: { type: Type.STRING, description: "Tên người ký." },
              appendices: {
                type: Type.ARRAY,
                description: "Danh sách các phụ lục đi kèm (nếu có).",
                items: {
                    type: Type.OBJECT,
                    properties: {
                        title: { type: Type.STRING },
                        content: { type: Type.ARRAY, items: { type: Type.STRING } }
                    }
                }
              }
            },
            required: ["content", "agencyName", "standard"]
          }
        }
      });
      
      break; 

    } catch (error: any) {
      lastError = error;
      const errorMessage = error.message || "";
      const isQuotaError = errorMessage.includes("429") || errorMessage.includes("Resource Exhausted") || errorMessage.includes("Quota exceeded");
      
      if (isQuotaError && retryCount < MAX_RETRIES) {
        retryCount++;
        const waitTime = Math.pow(2, retryCount) * 1000; 
        console.warn(`Gặp lỗi Quota, đang thử lại lần ${retryCount} sau ${waitTime}ms...`);
        await delay(waitTime);
      } else {
        throw error;
      }
    }
  }

  if (!response || !response.text) {
    throw new Error("Không nhận được phản hồi từ AI sau nhiều lần thử.");
  }

  try {
    const cleanJson = response.text.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsedData = JSON.parse(cleanJson) as ParsedDocData;

    // Default to decree30 if AI fails to categorize, but it shouldn't due to enum
    if (!parsedData.standard) {
        parsedData.standard = 'decree30';
    }

    const isPartyDoc = parsedData.standard === 'party36';

    // --- Post-processing: Deduplicate Header Info ---
    if (parsedData.content && Array.isArray(parsedData.content)) {
       const normalize = (str: string) => str ? str.toLowerCase().replace(/\s+/g, '').replace(/[^\p{L}\p{N}]/gu, '') : "";
       
       const titleNorm = normalize(parsedData.title);
       const abstractNorm = normalize(parsedData.abstract);
       const mottoNorm = normalize(parsedData.motto);
       const subMottoNorm = normalize(parsedData.subMotto);
       const agencyNorm = normalize(parsedData.agencyName);
       const govAgencyNorm = normalize(parsedData.governingAgency || "");

       const isMetadataLine = (line: string) => {
           const lineNorm = normalize(line);
           if (!lineNorm) return true; // Empty line
           
           if (titleNorm && lineNorm === titleNorm) return true;
           if (abstractNorm && lineNorm === abstractNorm) return true;
           if (mottoNorm && lineNorm === mottoNorm) return true;
           if (subMottoNorm && lineNorm === subMottoNorm) return true;
           if (agencyNorm && lineNorm === agencyNorm) return true;
           if (govAgencyNorm && lineNorm === govAgencyNorm) return true;

           if (titleNorm && abstractNorm && lineNorm.startsWith(titleNorm)) {
               if (lineNorm === (titleNorm + abstractNorm)) return true;
           }
           
           const commonHeaders = [
               "cộnghòaxãhộichủnghĩaviệtnam",
               "độclậptựdohạnhphúc",
               "đảngcộngsảnviệtnam"
           ];
           if (commonHeaders.includes(lineNorm)) return true;

           return false;
       };

       let startIndex = 0;
       for (let i = 0; i < Math.min(parsedData.content.length, 8); i++) { // Increased lookahead slightly
           if (isMetadataLine(parsedData.content[i])) {
               startIndex = i + 1;
           } else {
               // Heuristic check: if line is too long, it's likely content
               if (parsedData.content[i].length > 100) break;
           }
       }
       
       if (startIndex > 0) {
           parsedData.content = parsedData.content.slice(startIndex);
       }
    }

    // --- Post-processing: Deduplicate Recipients ---
    if (parsedData.recipient) {
       const rawList = parsedData.recipient.split(/[;,]/).map(x => x.trim()).filter(x => x);
       const uniqueList: string[] = [];
       const seen = new Set<string>();

       const normalize = (str: string) => str.toLowerCase().replace(/\s+/g, ' ');
       const agencyNorm = normalize(parsedData.agencyName || "");
       const governingNorm = normalize(parsedData.governingAgency || "");

       for (const item of rawList) {
           const itemNorm = normalize(item);
           if (seen.has(itemNorm)) continue;
           if (agencyNorm && itemNorm === agencyNorm) continue;
           if (governingNorm && itemNorm === governingNorm) continue;
           if (itemNorm.startsWith("lưu vt") || itemNorm.startsWith("lưu: vt") || itemNorm.startsWith("lưu văn thư")) continue;

           seen.add(itemNorm);
           uniqueList.push(item);
       }
       parsedData.recipient = uniqueList.join(isPartyDoc ? ", " : "; ");
    }

    return parsedData;
  } catch (e) {
    console.error("Failed to parse JSON", response.text);
    if (!response.text.trim().endsWith("}")) {
         throw new Error("Văn bản quá dài, AI không thể xử lý hết.");
    }
    throw new Error("Lỗi định dạng dữ liệu từ AI.");
  }
};

export { parseDocWithGemini };