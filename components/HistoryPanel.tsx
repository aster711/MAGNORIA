import React from 'react';
import { GeneratedContent } from '../types';

interface HistoryPanelProps {
  history: GeneratedContent[];
  onHistorySelect: (content: GeneratedContent) => void;
  width: number;
  onResizeStart: (event: React.MouseEvent) => void;
}

const HistoryPanel: React.FC<HistoryPanelProps> = ({ history, onHistorySelect, width, onResizeStart }) => {
  return (
    <aside 
      style={{ width: `${width}px` }} 
      className="flex-shrink-0 bg-brand-gray border-l border-brand-gray-light flex-col hidden md:flex relative"
    >
      <div
        onMouseDown={onResizeStart}
        className="absolute top-0 -left-1 w-2 h-full cursor-col-resize z-10 group"
        aria-label="履歴パネルのサイズを変更"
        role="separator"
        aria-orientation="vertical"
      >
        <div className="w-px h-full bg-brand-gray-light mx-auto group-hover:bg-brand-neon transition-colors duration-200"></div>
      </div>
      
      <div className="p-4 flex flex-col flex-1 min-h-0">
        <h2 className="text-xl font-bold mb-4 text-brand-neon text-center whitespace-nowrap">
          履歴
        </h2>
        <div className="overflow-y-auto flex-1 space-y-3 pr-1 -mr-2">
          {history.map((item, index) =>
            item.imageUrl ? (
              <button
                key={index}
                onClick={() => onHistorySelect(item)}
                className="block w-full rounded-lg overflow-hidden border-2 border-brand-gray-light hover:border-brand-neon focus:outline-none focus:border-brand-neon transition-all duration-200 group"
                aria-label={`履歴 ${index + 1} を表示`}
              >
                <img
                  src={item.imageUrl}
                  alt={`Generated image ${index + 1}`}
                  className="w-full h-full object-cover aspect-square group-hover:opacity-80 transition-opacity"
                />
              </button>
            ) : null
          )}
        </div>
      </div>
    </aside>
  );
};

export default HistoryPanel;