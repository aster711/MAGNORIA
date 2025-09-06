import React, { useState, useEffect, useCallback } from 'react';
import Header from './components/Header';
import ImageUploader from './components/ImageUploader';
import PromptInput from './components/PromptInput';
import GeneratedImage from './components/GeneratedImage';
import { LoadingOverlay } from './components/Spinner';
import HistoryPanel from './components/HistoryPanel';
import ImageMaskEditor from './components/ImageMaskEditor';
import { generateContentService, analyzePromptSafety } from './services/geminiService';
import { getApiKey, setApiKey as saveApiKey } from './services/apiKeyService';
import { UploadedImage, GeneratedContent } from './types';

// Define aspect ratio type for clarity and type safety
type AspectRatio = 'none' | '1:1' | '16:9' | '9:16';
const aspectRatios: AspectRatio[] = ['none', '16:9', '9:16', '1:1'];
const imageCounts: number[] = [1, 2, 4, 8];


const aspectRatioLabels: Record<AspectRatio, string> = {
    'none': '変更無',
    '16:9': '16:9',
    '9:16': '9:16',
    '1:1': '1:1',
};

const aspectRatioResolutions: Record<AspectRatio, string> = {
    'none': '元の画像の比率を維持します',
    '1:1': '320×320px (正方形,アイコン用)',
    '16:9': '2560×1440px (横長,PC用)',
    '9:16': '1080×1920px (縦長,スマホ用)',
};

// Helper to escape special characters for regex
const escapeRegExp = (string: string) => {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // $& means the whole matched string
};


const App: React.FC = () => {
  const [apiKey, setApiKey] = useState<string>(''); // The "active" key
  const [apiKeyInput, setApiKeyInput] = useState<string>(''); // The value in the input field
  const [isKeySaved, setIsKeySaved] = useState(true);

  const [images, setImages] = useState<UploadedImage[]>([]);
  const [prompt, setPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedContent, setGeneratedContent] = useState<GeneratedContent | null>(null);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [numberOfImages, setNumberOfImages] = useState<number>(1);
  const [history, setHistory] = useState<GeneratedContent[]>([]);
  const [isMaskEditorOpen, setIsMaskEditorOpen] = useState<boolean>(false);
  const [maskImage, setMaskImage] = useState<UploadedImage | null>(null);
  const [styleReferenceIndices, setStyleReferenceIndices] = useState<number[]>([]);
  const [blockedWords, setBlockedWords] = useState<string[]>([]);
  
  // State for resizable history panel
  const [historyPanelWidth, setHistoryPanelWidth] = useState(256); // Default width 16rem/256px
  const [isResizing, setIsResizing] = useState(false);

  // Effect to load API key from localStorage on initial load
  useEffect(() => {
    const storedKey = getApiKey();
    if (storedKey) {
        setApiKey(storedKey);
        setApiKeyInput(storedKey);
        setIsKeySaved(true);
    } else {
        setIsKeySaved(false);
    }
  }, []);

  // Effect to reset aspect ratio if 'none' is selected and all images are removed.
  useEffect(() => {
    if (images.length === 0 && aspectRatio === 'none') {
        setAspectRatio('16:9'); // Reset to a valid default for image generation
    }
     if (images.length === 0) {
        setMaskImage(null); // Clear mask if all images are removed
        setStyleReferenceIndices([]); // Clear style references if all images are removed
    }
  }, [images, aspectRatio]);

  // Effect for handling panel resize
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      // Prevent default to avoid text selection etc.
      e.preventDefault();
      
      const minWidth = 192; // 12rem
      const maxWidth = 512; // 32rem
      let newWidth = window.innerWidth - e.clientX;

      if (newWidth < minWidth) newWidth = minWidth;
      if (newWidth > maxWidth) newWidth = maxWidth;

      setHistoryPanelWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };
    
    if (isResizing) {
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const handleApiKeyInputChange = (value: string) => {
    setApiKeyInput(value);
    // If the input value is different from the saved key, mark as unsaved
    setIsKeySaved(value === apiKey);
  };

  const handleSaveApiKey = () => {
      saveApiKey(apiKeyInput);
      setApiKey(apiKeyInput);
      setIsKeySaved(true);
  };

  const handleImagesChange = (newImages: UploadedImage[]) => {
    // If we are adding the first image, set aspect ratio to 'none'
    if (images.length === 0 && newImages.length > 0) {
        setAspectRatio('none');
    }
     // Filter out style references that are no longer valid
    const newIndices = styleReferenceIndices.filter(index => index < newImages.length);
    if(newIndices.length !== styleReferenceIndices.length) {
        setStyleReferenceIndices(newIndices);
    }
    setImages(newImages);
  };
  
  const handleGenerate = useCallback(async () => {
    if (!apiKey) {
      setError('APIキーが設定されていません。');
      return;
    }
    if (!prompt && images.length === 0) {
      setError('画像をアップロードするか、プロンプトを入力してください。');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    setGeneratedContent(null);
    setBlockedWords([]);
    
    const maxRetries = 3;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const results = await generateContentService(prompt, images, aspectRatio, maskImage, styleReferenceIndices, numberOfImages);
            
            if (results && results.length > 0) {
                setGeneratedContent(results[0]);
                setHistory(prev => [...results, ...prev]);
            } else {
                throw new Error("APIが画像を返しませんでした。");
            }

            setError(null); // Clear error on success
            setIsLoading(false); // Stop loading on success
            return; // Exit function on success
        } catch (err) {
            console.error(`Attempt ${attempt} of ${maxRetries} failed.`, err);
            if (attempt === maxRetries) {
                if (err instanceof Error) {
                    setError(`画像の生成に3回失敗しました。${err.message}`);
                    if (err.message.includes('ブロックされました')) {
                        const badWords = await analyzePromptSafety(prompt);
                        setBlockedWords(badWords);
                    }
                } else {
                    setError('画像の生成中に不明なエラーが発生しました。');
                }
            } else {
                // Wait 1 second before retrying
                await new Promise(res => setTimeout(res, 1000));
            }
        }
    }
    // This is only reached after all retries have failed
    setIsLoading(false);
  }, [prompt, images, aspectRatio, maskImage, styleReferenceIndices, numberOfImages, apiKey]);
  
  // Effect for Shift+Enter shortcut
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
        if (event.shiftKey && event.key === 'Enter') {
            event.preventDefault(); // Prevent new line in textarea
            const canGenerate = !isLoading && (prompt.trim() !== '' || images.length > 0) && !!apiKey;
            if (canGenerate) {
                handleGenerate();
            }
        }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
        window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isLoading, prompt, images, apiKey, handleGenerate]);


  const handleHistorySelect = (content: GeneratedContent) => {
    setGeneratedContent(content);
  };

  const handleMaskSave = (maskBase64: string) => {
    setMaskImage({
        base64: maskBase64.split(',')[1],
        mimeType: 'image/png',
        name: 'mask.png'
    });
    setIsMaskEditorOpen(false);
  };

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  return (
    <div className="h-screen bg-brand-dark font-sans flex flex-col">
      {isLoading && <LoadingOverlay />}
      {isMaskEditorOpen && images.length > 0 && (
        <ImageMaskEditor
            image={images[0]}
            onClose={() => setIsMaskEditorOpen(false)}
            onSave={handleMaskSave}
        />
      )}
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
            <div className="max-w-2xl mx-auto">
              <div className="bg-brand-gray p-6 md:p-8 rounded-xl shadow-2xl shadow-black/30 border border-brand-gray-light">
                <div className="space-y-6">

                  <div>
                      <label htmlFor="api-key-input" className="block text-lg font-semibold mb-2 text-brand-light">
                          Gemini APIキー
                      </label>
                      <div className="flex gap-2">
                          <input
                              id="api-key-input"
                              type="password"
                              value={apiKeyInput}
                              onChange={(e) => handleApiKeyInputChange(e.target.value)}
                              placeholder="ここにAPIキーを貼り付け"
                              className="flex-grow p-2 bg-brand-gray border-2 border-brand-gray-light rounded-lg text-brand-light placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-neon focus:border-brand-neon transition-all duration-300"
                          />
                          <button
                              onClick={handleSaveApiKey}
                              disabled={isKeySaved}
                              className="px-4 py-2 rounded-lg font-semibold transition-all duration-200 bg-brand-gray-light text-brand-light hover:bg-brand-neon/50 disabled:bg-brand-neon/50 disabled:cursor-not-allowed"
                          >
                              {isKeySaved ? '保存済み' : '保存'}
                          </button>
                      </div>
                      <p className="text-sm text-gray-400 mt-2">
                          APIキーはブラウザ内にのみ保存されます。
                          <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-brand-neon hover:underline ml-1">
                              APIキーの取得はこちら
                          </a>
                      </p>
                  </div>

                  <ImageUploader 
                    images={images} 
                    onImagesChange={handleImagesChange}
                    styleReferenceIndices={styleReferenceIndices}
                    onStyleReferenceChange={setStyleReferenceIndices}
                  />
                  <PromptInput prompt={prompt} onPromptChange={setPrompt} disabled={isLoading} />
                  
                  <div>
                      <label className="block text-lg font-semibold mb-2 text-brand-light">
                          アスペクト比
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                          <div className="flex flex-wrap gap-2">
                            {aspectRatios.map((ratio) => {
                                const isDisabled = ratio === 'none' && images.length === 0;
                                return (
                                  <button
                                      key={ratio}
                                      onClick={() => setAspectRatio(ratio)}
                                      disabled={isDisabled}
                                      className={`px-4 py-2 rounded-lg font-semibold transition-all duration-200 text-sm md:text-base ${
                                          aspectRatio === ratio
                                          ? 'bg-brand-neon text-brand-dark shadow-neon'
                                          : 'bg-brand-gray-light text-brand-light hover:bg-brand-neon/50'
                                      } ${
                                          isDisabled ? 'opacity-50 cursor-not-allowed' : ''
                                      }`}
                                      aria-pressed={aspectRatio === ratio}
                                  >
                                      {aspectRatioLabels[ratio]}
                                  </button>
                                );
                            })}
                          </div>
                          <div className="ml-auto flex items-center gap-2 pl-2">
                               {maskImage && (
                                    <div className="flex items-center gap-2 animate-fade-in">
                                        <span className="text-sm text-brand-neon font-semibold">マスク適用中</span>
                                        <button 
                                            onClick={() => setMaskImage(null)}
                                            className="text-gray-400 hover:text-white transition-colors"
                                            aria-label="マスクをクリア"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                            </svg>
                                        </button>
                                    </div>
                                )}
                                <button 
                                    onClick={() => setIsMaskEditorOpen(true)} 
                                    disabled={images.length === 0 || isLoading}
                                    className="px-4 py-2 rounded-lg font-semibold transition-all duration-200 text-sm md:text-base bg-brand-gray-light text-brand-light hover:bg-brand-neon/50 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    変更部分を指定
                                </button>
                          </div>
                      </div>
                      <p className="text-sm text-gray-400 mt-2 h-5">
                          {aspectRatioResolutions[aspectRatio]}
                      </p>
                  </div>

                  <div>
                      <label className="block text-lg font-semibold mb-2 text-brand-light">
                          生成枚数
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                          {imageCounts.map((count) => {
                              return (
                                <button
                                    key={count}
                                    onClick={() => setNumberOfImages(count)}
                                    className={`px-4 py-2 rounded-lg font-semibold transition-all duration-200 text-sm md:text-base ${
                                        numberOfImages === count
                                        ? 'bg-brand-neon text-brand-dark shadow-neon'
                                        : 'bg-brand-gray-light text-brand-light hover:bg-brand-neon/50'
                                    }`}
                                    aria-pressed={numberOfImages === count}
                                >
                                    {count}
                                </button>
                              );
                          })}
                      </div>
                      <p className="text-sm text-gray-400 mt-2 h-5">
                          一度に生成する画像の枚数を選択します。
                      </p>
                  </div>

                  <button
                    onClick={handleGenerate}
                    disabled={isLoading || (!prompt && images.length === 0) || !apiKey}
                    className="w-full bg-brand-neon text-brand-dark font-bold text-lg py-3 px-6 rounded-full hover:bg-white hover:shadow-neon disabled:bg-gray-500 disabled:shadow-none disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 flex items-center justify-center"
                  >
                    {isLoading ? (
                        <>
                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            生成中...
                        </>
                    ) : (
                      'スタート'
                    )}
                  </button>

                  {error && (
                    <div className="bg-red-900/50 border border-red-500 text-red-300 px-4 py-3 rounded-lg text-center">
                      <p>{error}</p>
                      {blockedWords.length > 0 && (
                        <div className="mt-2 text-left bg-brand-dark p-2 rounded">
                            <p className="font-semibold">問題の可能性がある単語:</p>
                            <div className="break-words p-1 text-base">
                            {prompt.split(new RegExp(`(${blockedWords.map(escapeRegExp).join('|')})`, 'gi')).map((part, index) =>
                                blockedWords.some(word => part.toLowerCase() === word.toLowerCase()) ? (
                                <span key={index} className="bg-red-600 text-white px-1 rounded">{part}</span>
                                ) : (
                                <span key={index}>{part}</span>
                                )
                            )}
                            </div>
                        </div>
                        )}
                    </div>
                  )}
                </div>
              </div>
              
              {generatedContent && <GeneratedImage content={generatedContent} />}

            </div>
        </main>
        {history.length > 0 && (
          <HistoryPanel 
            history={history} 
            onHistorySelect={handleHistorySelect}
            width={historyPanelWidth}
            onResizeStart={handleResizeStart}
          />
        )}
      </div>
    </div>
  );
};

export default App;