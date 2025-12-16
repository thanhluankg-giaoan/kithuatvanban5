
export type DocStandard = 'decree30' | 'party36';

export interface DocAppendix {
  title: string; // Tiêu đề phụ lục (VD: "Phụ lục 01: Danh sách...")
  content: string[]; // Nội dung phụ lục (bao gồm cả bảng biểu dạng Markdown)
}

export interface ParsedDocData {
  standard?: DocStandard; // AI tự động nhận diện chuẩn (party36 hoặc decree30)
  governingAgency?: string; // Tên cơ quan chủ quản (nếu có) - Cỡ 12-13, đứng
  agencyName: string; // Tên cơ quan ban hành - Cỡ 12-13, đứng, đậm
  docNumber: string; // Số ký hiệu - Cỡ 13, đứng
  motto: string; // Quốc hiệu (HC) hoặc "ĐẢNG CỘNG SẢN VIỆT NAM" (Đảng)
  subMotto: string; // Tiêu ngữ (HC) hoặc Trống (Đảng)
  dateLocation: string; // Địa danh, ngày tháng - Cỡ 13-14, nghiêng
  title: string; // Tên loại văn bản - Cỡ 13-14, in hoa, đứng, đậm
  abstract?: string; // Trích yếu nội dung - Cỡ 13-14, đứng, đậm, gạch chân bên dưới
  content: string[]; // Nội dung - Cỡ 13-14, đứng. Có thể chứa Markdown Table
  recipient: string; // Nơi nhận - Cỡ 11, đứng
  signerTitle: string; // Chức vụ người ký - Cỡ 13-14, đứng, đậm
  signerName: string; // Tên người ký - Cỡ 13-14, đứng, đậm
  appendices?: DocAppendix[]; // Danh sách các phụ lục đính kèm
}

export enum AppState {
  IDLE,
  READING_FILE,
  ANALYZING_AI,
  GENERATING_DOC,
  COMPLETED,
  ERROR
}