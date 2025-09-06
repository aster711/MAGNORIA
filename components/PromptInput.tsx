
import React from 'react';

interface PromptInputProps {
  prompt: string;
  onPromptChange: (prompt: string) => void;
  disabled: boolean;
}

const PromptInput: React.FC<PromptInputProps> = ({ prompt, onPromptChange, disabled }) => {
  return (
    <div className="w-full">
      <label htmlFor="prompt-input" className="block text-lg font-semibold mb-2 text-brand-light">
        プロンプト (日本語又は英語)
      </label>
      <textarea
        id="prompt-input"
        value={prompt}
        onChange={(e) => onPromptChange(e.target.value)}
        disabled={disabled}
        placeholder="例: Aの猫をBの宇宙の背景に入れてください"
        className="w-full h-32 p-4 bg-brand-gray border-2 border-brand-gray-light rounded-lg text-brand-light placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-neon focus:border-brand-neon transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
      />
    </div>
  );
};

export default PromptInput;