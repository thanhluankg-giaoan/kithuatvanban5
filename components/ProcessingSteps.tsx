import React from 'react';
import { Loader2, CheckCircle2, FileText, Sparkles, FileOutput } from 'lucide-react';
import { AppState } from '../types';

interface ProcessingStepsProps {
  currentState: AppState;
}

const ProcessingSteps: React.FC<ProcessingStepsProps> = ({ currentState }) => {
  const steps = [
    { state: AppState.READING_FILE, label: "Đọc file gốc", icon: FileText },
    { state: AppState.ANALYZING_AI, label: "AI Chuẩn hóa nội dung", icon: Sparkles },
    { state: AppState.GENERATING_DOC, label: "Tạo file chuẩn", icon: FileOutput },
  ];

  return (
    <div className="w-full max-w-lg mx-auto mt-8 space-y-4">
      {steps.map((step, idx) => {
        const isActive = currentState === step.state;
        const isCompleted = currentState > step.state || currentState === AppState.COMPLETED;
        const isPending = currentState < step.state;

        return (
          <div 
            key={idx} 
            className={`flex items-center p-4 rounded-lg border transition-all duration-300 ${
              isActive ? 'bg-blue-50 border-blue-200 shadow-sm' : 
              isCompleted ? 'bg-green-50 border-green-200 opacity-70' : 
              'bg-white border-gray-100 opacity-50'
            }`}
          >
            <div className={`mr-4 p-2 rounded-full ${
              isActive ? 'bg-blue-100 text-blue-600' :
              isCompleted ? 'bg-green-100 text-green-600' :
              'bg-gray-100 text-gray-400'
            }`}>
              {isActive ? <Loader2 className="w-6 h-6 animate-spin" /> : 
               isCompleted ? <CheckCircle2 className="w-6 h-6" /> :
               <step.icon className="w-6 h-6" />
              }
            </div>
            <div className="flex-1">
              <h3 className={`font-medium ${isActive ? 'text-blue-900' : isCompleted ? 'text-green-900' : 'text-gray-500'}`}>
                {step.label}
              </h3>
              {isActive && <p className="text-xs text-blue-600 mt-1">Đang xử lý...</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ProcessingSteps;
