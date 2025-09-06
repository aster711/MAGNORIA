
import React from 'react';
import { GeneratedContent } from '../types';

interface GeneratedImageProps {
  content: GeneratedContent | null;
}

const GeneratedImage: React.FC<GeneratedImageProps> = ({ content }) => {
  if (!content) return null;

  return (
    <div className="w-full mt-8 p-6 bg-brand-gray rounded-xl border border-brand-gray-light animate-fade-in">
        <h2 className="text-2xl font-bold mb-4 text-center text-brand-neon">生成結果</h2>
        <div className="space-y-6">
            {content.imageUrl && (
                <div className="flex flex-col items-center">
                    <img
                        src={content.imageUrl}
                        alt="Generated content"
                        className="max-w-full h-auto rounded-lg shadow-lg shadow-black/50"
                    />
                     <a
                        href={content.imageUrl}
                        download="generated-image.png"
                        className="mt-4 inline-block bg-brand-neon text-brand-dark font-bold py-2 px-6 rounded-full hover:bg-white hover:shadow-neon transition-all duration-300"
                        >
                        ダウンロード
                    </a>
                </div>
            )}
            {content.text && (
                <div className="bg-brand-dark p-4 rounded-lg">
                    <p className="text-brand-light text-center">{content.text}</p>
                </div>
            )}
        </div>
    </div>
  );
};

export default GeneratedImage;
