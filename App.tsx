import React, { useState, useCallback, useEffect } from 'react';
import mammoth from 'mammoth';
import { UploadCloud, FileType, Check, AlertCircle, Download, RefreshCcw, Eye, Settings, MoveVertical, BookOpen, RotateCw, FileText, Monitor, FileInput, Key, Wand2 } from 'lucide-react';
import ProcessingSteps from './components/ProcessingSteps';
import DocumentPreview from './components/DocumentPreview';
import ApiKeyInput from './components/ApiKeyInput';
import { AppState, ParsedDocData, DocStandard } from './types';
import { parseDocWithGemini, GeminiInput } from './services/geminiService';
import { generateDecree30Doc, generateRawDoc, DocGenOptions } from './services/docGenerator';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedBlob, setGeneratedBlob] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [parsedData, setParsedData] = useState<ParsedDocData | null>(null);
  const [currentInput, setCurrentInput] = useState<GeminiInput | null>(null);
  
  // API Key State
  const [apiKey, setApiKey] = useState<string>("");
  const [isKeyConfigured, setIsKeyConfigured] = useState<boolean>(false);

  // PDF Preview State
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [isPdf, setIsPdf] = useState<boolean>(false);
  const [showOriginal, setShowOriginal] = useState<boolean>(false);

  const [lineStyle, setLineStyle] = useState<"single" | "double" | "thick">("single");
  const [mottoSpacing, setMottoSpacing] = useState<number>(1); 
  const [abstractSpacing, setAbstractSpacing] = useState<number>(1); 
  const [docStandard, setDocStandard] = useState<DocStandard>('decree30');

  useEffect(() => {
    const savedKey = localStorage.getItem("gemini_api_key");
    if (savedKey) {
      setApiKey(savedKey);
      setIsKeyConfigured(true);
    }
  }, []);

  const handleSaveApiKey = (key: string) => {
    setApiKey(key);
    localStorage.setItem("gemini_api_key", key);
    setIsKeyConfigured(true);
  };

  const handleChangeApiKey = () => {
    if (window.confirm("Bạn có chắc chắn muốn xóa API Key hiện tại không? Bạn sẽ cần nhập lại key mới.")) {
      setApiKey("");
      localStorage.removeItem("gemini_api_key");
      setIsKeyConfigured(false);
      handleReset(); // Reset app state when key changes
    }
  };

  // Logic to process text/file -> AI -> Docx
  const processInput = async (input: GeminiInput) => {
    try {
        setAppState(AppState.ANALYZING_AI);
        // AI detects the standard automatically now
        const parsedDataResult = await parseDocWithGemini(input, apiKey);
        
        if (!parsedDataResult) {
            throw new Error("Không thể đọc nội dung file.");
        }

        // Use the detected standard, fallback to decree30 if missing
        const detectedStandard = parsedDataResult.standard || 'decree30';
        setDocStandard(detectedStandard);
        setParsedData(parsedDataResult);

        setAppState(AppState.GENERATING_DOC);
        
        const blob = await generateDecree30Doc(parsedDataResult, { 
            lineStyle, 
            mottoSpacing, 
            abstractSpacing,
            standard: detectedStandard // Pass detected standard
        });
        
        setGeneratedBlob(blob);
        setAppState(AppState.COMPLETED);
    } catch (err: any) {
        console.error(err);
        let message = err.message || "Đã xảy ra lỗi không xác định.";
        if (message.includes("400") || message.includes("INVALID_ARGUMENT") || message.includes("API Key")) {
           message = "Lỗi kết nối AI: " + message;
        }
        setErrorMsg(message);
        setAppState(AppState.ERROR);
    }
  };

  const regenerateDoc = async (data: ParsedDocData, style: "single" | "double" | "thick", mSpacing: number, aSpacing: number, standard: DocStandard) => {
      const blob = await generateDecree30Doc(data, { 
          lineStyle: style, 
          mottoSpacing: mSpacing,
          abstractSpacing: aSpacing,
          standard: standard
      });
      setGeneratedBlob(blob);
  };

  const handleRegenerateAI = async () => {
      if (currentInput) {
          await processInput(currentInput);
      }
  };

  const handleStandardChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
     const newStandard = e.target.value as DocStandard;
     setDocStandard(newStandard);
     if (parsedData) {
         // Allow manual override of the standard after AI detection
         await regenerateDoc(parsedData, lineStyle, mottoSpacing, abstractSpacing, newStandard);
     }
  };

  const handleLineStyleChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
      const newStyle = e.target.value as "single" | "double" | "thick";
      setLineStyle(newStyle);
      if (parsedData) {
          await regenerateDoc(parsedData, newStyle, mottoSpacing, abstractSpacing, docStandard);
      }
  };

  const handleMottoSpacingChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const newSpacing = parseFloat(e.target.value);
      setMottoSpacing(newSpacing);
      if (parsedData) {
          await regenerateDoc(parsedData, lineStyle, newSpacing, abstractSpacing, docStandard);
      }
  };

  const handleAbstractSpacingChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const newSpacing = parseFloat(e.target.value);
      setAbstractSpacing(newSpacing);
      if (parsedData) {
          await regenerateDoc(parsedData, lineStyle, mottoSpacing, newSpacing, docStandard);
      }
  };

  // Helper to convert file to Base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        // Remove data url prefix (e.g. "data:application/pdf;base64,")
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Reset old preview
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);

    setFileName(file.name.replace(/\.[^/.]+$/, ""));
    setAppState(AppState.READING_FILE);
    setErrorMsg(null);
    setGeneratedBlob(null);
    setParsedData(null);
    setCurrentInput(null);
    setShowOriginal(false);
    
    try {
      const extension = file.name.split('.').pop()?.toLowerCase() || '';
      const supportedWordFormats = ['docx', 'docm', 'dotx', 'dotm'];
      const legacyWordFormats = ['doc', 'dot'];
      const supportedPdfFormats = ['pdf'];

      if (![...supportedWordFormats, ...legacyWordFormats, ...supportedPdfFormats].includes(extension)) {
        throw new Error("Định dạng file chưa được hỗ trợ. Vui lòng sử dụng Word (.doc, .docx) hoặc PDF (.pdf).");
      }

      let inputData: GeminiInput;

      // CASE 1: PDF File
      if (supportedPdfFormats.includes(extension)) {
         setIsPdf(true);
         const previewUrl = URL.createObjectURL(file);
         setFilePreviewUrl(previewUrl);

         const base64Data = await fileToBase64(file);
         inputData = {
             type: 'file',
             data: base64Data,
             mimeType: 'application/pdf'
         };
      } 
      // CASE 2: Word File
      else {
          setIsPdf(false);
          setFilePreviewUrl(null);

          let rawText = "";

          // 1. Try Mammoth for docx
          if (supportedWordFormats.includes(extension)) {
            try {
              const arrayBuffer = await file.arrayBuffer();
              const result = await mammoth.extractRawText({ arrayBuffer });
              if (result.value && result.value.trim().length > 0) {
                rawText = result.value;
              }
            } catch (e) {
              console.warn("Mammoth text extraction failed:", e);
            }
          }

          // 2. Fallback or use TextDecoder for binary doc
          if (!rawText) {
            const buffer = await file.arrayBuffer();
            const uint8 = new Uint8Array(buffer);
            let nulls = 0;
            for(let i=0; i<Math.min(500, uint8.length); i++) { if(uint8[i] === 0) nulls++; }
            let extracted = "";
            const isUtf16 = nulls > 100;

            try {
                const decoder = new TextDecoder(isUtf16 ? "utf-16le" : "utf-8", { fatal: false, ignoreBOM: true });
                extracted = decoder.decode(buffer);
            } catch (e) {
                extracted = await file.text(); 
            }
            extracted = extracted.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/g, " ");
            if (extracted.trim().length < 20) {
                 throw new Error("Không tìm thấy nội dung văn bản trong file.");
            }
            rawText = extracted;
          }

          inputData = { type: 'text', content: rawText };
      }

      // Save raw content and start processing
      setCurrentInput(inputData);
      // We pass inputs to AI now, AI decides the standard
      await processInput(inputData);

    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Lỗi khi đọc file.");
      setAppState(AppState.ERROR);
    }
  }, [lineStyle, mottoSpacing, abstractSpacing, filePreviewUrl, apiKey]);

  const saveFile = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownload = () => {
    if (generatedBlob) {
      saveFile(generatedBlob, `${fileName}_${docStandard === 'party36' ? 'ChuanDang36' : 'ChuanNghiDinh30'}.docx`);
    }
  };

  const handleDownloadRaw = async () => {
    if (parsedData) {
        const blob = await generateRawDoc(parsedData);
        saveFile(blob, `${fileName}_NoiDungTho.docx`);
    }
  };

  const handleReset = () => {
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setAppState(AppState.IDLE);
    setGeneratedBlob(null);
    setParsedData(null);
    setErrorMsg(null);
    setFileName("");
    setCurrentInput(null);
    setFilePreviewUrl(null);
    setIsPdf(false);
  };

  if (!isKeyConfigured) {
    return <ApiKeyInput onSave={handleSaveApiKey} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center py-12 px-4 sm:px-6 lg:px-8 relative">
      <div className="max-w-6xl w-full space-y-8">
        
        {/* Header */}
        <div className="text-center relative">
          <div className="absolute top-0 right-0">
             <button 
                onClick={handleChangeApiKey}
                className="inline-flex items-center px-3 py-1.5 border border-gray-200 shadow-sm text-xs font-medium rounded text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                title="Đổi API Key"
             >
                <Key className="w-3 h-3 mr-1" />
                Đổi Key
             </button>
          </div>
          <h1 className="text-4xl font-extrabold text-blue-900 tracking-tight mt-10">
            CHUẨN HÓA KĨ THUẬT TRÌNH BÀY VĂN BẢN
          </h1>
          <p className="mt-4 text-lg text-gray-600 max-w-2xl mx-auto">
            Liên hệ Zalo: 0987.881.443 Mr.Luân.
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
          <div className="p-8">
            
            {/* Upload Section */}
            {appState === AppState.IDLE && (
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-blue-200 rounded-xl p-12 bg-blue-50/50 hover:bg-blue-50 transition-colors cursor-pointer group relative mt-4">
                <input 
                  type="file" 
                  accept=".doc,.docx,.docm,.dot,.dotx,.dotm,.pdf"
                  onChange={handleFileUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="p-4 bg-white rounded-full shadow-sm mb-4 group-hover:scale-110 transition-transform">
                  <UploadCloud className="w-10 h-10 text-blue-600" />
                </div>
                <p className="text-xl font-semibold text-gray-800">Tải lên văn bản (Word, PDF)</p>
                <p className="text-sm text-gray-500 mt-2 text-center max-w-md">
                   Hệ thống sẽ <span className="font-bold text-blue-600">TỰ ĐỘNG NHẬN DIỆN</span> loại văn bản (Đảng/Hành chính) để chuẩn hóa.
                </p>
              </div>
            )}

            {/* Processing State */}
            {(appState !== AppState.IDLE && appState !== AppState.COMPLETED && appState !== AppState.ERROR) && (
              <ProcessingSteps currentState={appState} />
            )}

            {/* Error State */}
            {appState === AppState.ERROR && (
              <div className="text-center py-8">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100 mb-4">
                  <AlertCircle className="w-8 h-8 text-red-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Xử lý thất bại</h3>
                <p className="text-gray-600 mb-6 max-w-lg mx-auto">{errorMsg}</p>
                <button 
                  onClick={handleReset}
                  className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
                >
                  <RefreshCcw className="w-5 h-5 mr-2" />
                  Thử lại
                </button>
              </div>
            )}

            {/* Success State & Preview */}
            {appState === AppState.COMPLETED && (
              <div className="flex flex-col items-center">
                <div className="text-center py-6 w-full">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 mb-4">
                    <Check className="w-8 h-8 text-green-600" />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">Đã chuẩn hóa thành công!</h3>
                  <div className="flex items-center justify-center text-blue-600 mb-6">
                      <Wand2 className="w-4 h-4 mr-2" />
                      <span>Đã nhận diện: <strong>{docStandard === 'party36' ? 'Văn bản Đảng (HD 36)' : 'Văn bản Hành chính (NĐ 30)'}</strong></span>
                  </div>
                  
                  {/* Options Selector - Now including Manual Override for Standard */}
                  <div className="flex flex-col xl:flex-row items-center justify-center gap-6 mb-6 bg-gray-50 p-4 rounded-lg border border-gray-200">
                      
                       {/* Standard Overrider */}
                       <div className="flex items-center text-gray-700 font-medium">
                          <BookOpen className="w-5 h-5 mr-2 text-gray-500" />
                          <span className="mr-2">Loại VB:</span>
                          <div className="flex bg-white rounded-md border border-gray-300 overflow-hidden">
                              <label className={`px-3 py-1.5 cursor-pointer text-sm ${docStandard === 'decree30' ? 'bg-blue-100 text-blue-700 font-bold' : 'hover:bg-gray-50'}`}>
                                  <input 
                                      type="radio" 
                                      name="standardOverride" 
                                      value="decree30" 
                                      checked={docStandard === 'decree30'}
                                      onChange={handleStandardChange}
                                      className="hidden" 
                                  />
                                  Hành chính
                              </label>
                              <div className="w-px bg-gray-300"></div>
                              <label className={`px-3 py-1.5 cursor-pointer text-sm ${docStandard === 'party36' ? 'bg-red-100 text-red-700 font-bold' : 'hover:bg-gray-50'}`}>
                                  <input 
                                      type="radio" 
                                      name="standardOverride" 
                                      value="party36" 
                                      checked={docStandard === 'party36'}
                                      onChange={handleStandardChange}
                                      className="hidden" 
                                  />
                                  Đảng
                              </label>
                          </div>
                      </div>

                      {/* Line Style Selector */}
                      <div className="flex items-center text-gray-700 font-medium">
                          <Settings className="w-5 h-5 mr-2 text-gray-500" />
                          <span className="mr-2">Kiểu kẻ:</span>
                          <select 
                              value={lineStyle}
                              onChange={handleLineStyleChange}
                              className="block w-24 px-2 py-1.5 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                          >
                              <option value="single">Nét đơn</option>
                              <option value="double">Nét đôi</option>
                              <option value="thick">Nét đậm</option>
                          </select>
                      </div>

                      {/* Motto Spacing Slider */}
                      <div className="flex items-center text-gray-700 font-medium">
                          <MoveVertical className="w-5 h-5 mr-2 text-gray-500" />
                          <span className="mr-2 whitespace-nowrap">KC Tiêu ngữ:</span>
                          <input 
                              type="range"
                              min="0"
                              max="10"
                              step="0.5"
                              value={mottoSpacing}
                              onChange={handleMottoSpacingChange}
                              className="w-20 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                          />
                      </div>

                      {/* Abstract Spacing Slider */}
                       <div className="flex items-center text-gray-700 font-medium">
                          <MoveVertical className="w-5 h-5 mr-2 text-gray-500" />
                          <span className="mr-2 whitespace-nowrap">KC Trích yếu:</span>
                          <input 
                              type="range"
                              min="0"
                              max="10"
                              step="0.5"
                              value={abstractSpacing}
                              onChange={handleAbstractSpacingChange}
                              className="w-20 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                          />
                      </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8 flex-wrap">
                    <button 
                      onClick={handleDownload}
                      className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-lg font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 shadow-lg hover:shadow-xl transition-all"
                    >
                      <Download className="w-5 h-5 mr-2" />
                      Tải về (.docx)
                    </button>

                    <button 
                      onClick={handleDownloadRaw}
                      className="inline-flex items-center justify-center px-6 py-3 border border-blue-300 text-lg font-medium rounded-lg text-blue-800 bg-white hover:bg-blue-50 shadow-sm transition-all"
                    >
                      <FileText className="w-5 h-5 mr-2" />
                      Tải nội dung thô (.docx)
                    </button>
                    
                    <button 
                      onClick={handleRegenerateAI}
                      className="inline-flex items-center justify-center px-6 py-3 border border-blue-200 text-lg font-medium rounded-lg text-blue-700 bg-blue-50 hover:bg-blue-100 transition-all"
                    >
                      <RotateCw className="w-5 h-5 mr-2" />
                      Tạo lại (AI)
                    </button>

                    <button 
                      onClick={handleReset}
                      className="inline-flex items-center justify-center px-6 py-3 border border-gray-300 text-lg font-medium rounded-lg text-gray-700 bg-white hover:bg-gray-50"
                    >
                      Làm văn bản khác
                    </button>
                  </div>
                </div>

                {/* Content Section: Preview & Original File */}
                <div className="flex flex-col xl:flex-row gap-6 w-full items-start">
                   {/* Left Column: Original File (PDF only) */}
                   {isPdf && filePreviewUrl && (
                       <div className={`w-full ${showOriginal ? 'xl:w-1/2' : 'xl:w-auto'} transition-all duration-300`}>
                            <div className="mb-2 flex justify-center xl:justify-start">
                                <button 
                                    onClick={() => setShowOriginal(!showOriginal)}
                                    className="inline-flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium"
                                >
                                    <FileInput className="w-5 h-5 mr-2" />
                                    {showOriginal ? "Ẩn file gốc" : "Xem file gốc (PDF)"}
                                </button>
                            </div>
                            
                            {showOriginal && (
                                <div className="border border-gray-300 rounded-lg shadow-md overflow-hidden bg-gray-100 h-[850px]">
                                    <iframe 
                                        src={filePreviewUrl} 
                                        className="w-full h-full"
                                        title="Original PDF Preview"
                                    />
                                </div>
                            )}
                       </div>
                   )}

                   {/* Right Column: Parsed Document Preview */}
                   {parsedData && (
                      <div className={`w-full ${isPdf && showOriginal ? 'xl:w-1/2' : 'xl:w-full'} transition-all duration-300`}>
                         <div className="flex items-center justify-center xl:justify-center space-x-2 text-blue-900 font-semibold mb-2 h-10">
                            <Eye className="w-5 h-5" />
                            <span>Xem trước nội dung ({docStandard === 'party36' ? 'Chuẩn Đảng' : 'Chuẩn Hành chính'})</span>
                         </div>
                         <DocumentPreview 
                            data={parsedData} 
                            lineStyle={lineStyle} 
                            mottoSpacing={mottoSpacing}
                            abstractSpacing={abstractSpacing}
                            standard={docStandard}
                        />
                      </div>
                   )}
                </div>

              </div>
            )}

          </div>
          
          {/* Footer Info */}
          <div className="bg-gray-50 px-8 py-4 border-t border-gray-100 flex justify-between items-center text-sm text-gray-500">
             <span>Phiên bản 1.9.0</span>
             <span className="flex items-center"><FileType className="w-4 h-4 mr-1"/> Hỗ trợ Smart Read cho .doc cũ & PDF</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;