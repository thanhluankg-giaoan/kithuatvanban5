import React, { useState } from 'react';
import { Key, ExternalLink, ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';

interface ApiKeyInputProps {
  onSave: (key: string) => void;
}

const ApiKeyInput: React.FC<ApiKeyInputProps> = ({ onSave }) => {
  const [inputValue, setInputValue] = useState('');
  const [error, setError] = useState('');
  const [isVisible, setIsVisible] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedKey = inputValue.trim();
    if (cleanedKey.length < 30) {
      setError('Mã API Key có vẻ không hợp lệ (quá ngắn).');
      return;
    }
    onSave(cleanedKey);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 transition-all duration-300">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden relative border border-white/20">
        
        {/* Decorative Top Bar */}
        <div className="h-2 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600"></div>

        <div className="p-8">
          {/* Header Section */}
          <div className="text-center mb-8">
            <div className="mx-auto w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4 shadow-sm border border-blue-100">
              <Key className="w-8 h-8 text-blue-600" />
            </div>
            <h2 className="text-3xl font-bold text-gray-900 tracking-tight">ĐĂNG NHẬP API</h2>
            <p className="text-gray-500 mt-2 text-base">
              Kết nối với Google AI để sử dụng tính năng chuẩn hóa văn bản thông minh.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <div className="flex justify-between items-center mb-2">
                <label htmlFor="apiKey" className="block text-sm font-semibold text-gray-700">
                  Google AI Studio Key
                </label>
                <div className="flex items-center text-xs text-green-600 font-medium bg-green-50 px-2 py-1 rounded-full">
                  <ShieldCheck className="w-3 h-3 mr-1" />
                  Lưu trữ an toàn trên trình duyệt
                </div>
              </div>
              
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                </div>
                <input
                  type={isVisible ? "text" : "password"}
                  id="apiKey"
                  value={inputValue}
                  onChange={(e) => {
                    setInputValue(e.target.value);
                    setError('');
                  }}
                  placeholder="Dán mã API Key của bạn vào đây..."
                  className="block w-full pl-10 pr-12 py-3.5 border border-gray-300 rounded-xl leading-5 bg-gray-50 text-gray-900 placeholder-gray-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 sm:text-sm"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setIsVisible(!isVisible)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer"
                >
                  {isVisible ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
              
              {error ? (
                <p className="mt-2 text-sm text-red-600 flex items-center animate-pulse">
                  <span className="mr-1">⚠</span> {error}
                </p>
              ) : (
                <p className="mt-2 text-xs text-gray-400">
                  Ví dụ định dạng: AIzaSy...
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={!inputValue}
              className="group w-full flex items-center justify-center px-4 py-3.5 border border-transparent text-base font-bold rounded-xl text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg hover:shadow-blue-500/30 transform hover:-translate-y-0.5"
            >
              Kích hoạt ngay
              <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </form>

          {/* Footer / Instructions */}
          <div className="mt-8 pt-6 border-t border-gray-100 bg-gray-50/50 -mx-8 px-8 pb-2">
            <div className="flex flex-col items-center justify-center space-y-3">
              <span className="text-sm text-gray-500">Bạn chưa có mã API Key?</span>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-4 py-2 border border-blue-200 shadow-sm text-sm font-medium rounded-lg text-blue-700 bg-white hover:bg-blue-50 hover:border-blue-300 transition-all duration-200"
              >
                <ExternalLink className="mr-2 w-4 h-4" />
                Lấy Key miễn phí tại Google AI Studio
              </a>
              <p className="text-xs text-gray-400 text-center max-w-xs pt-2">
                *Key được cung cấp miễn phí bởi Google. Chọn "Create API key" trong dự án mới.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApiKeyInput;