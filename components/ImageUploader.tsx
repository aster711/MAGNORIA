import React, { useRef, useState } from 'react';
import { UploadedImage } from '../types';

interface ImageUploaderProps {
  images: UploadedImage[];
  onImagesChange: (images: UploadedImage[]) => void;
  styleReferenceIndices: number[];
  onStyleReferenceChange: (indices: number[]) => void;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ images, onImagesChange, styleReferenceIndices, onStyleReferenceChange }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const toBase64 = (file: File): Promise<string | ArrayBuffer | null> => 
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });

  const getDimensions = (file: File): Promise<{ width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.width, height: img.height });
        URL.revokeObjectURL(img.src); // Clean up object URL
      };
      img.onerror = (err) => {
        reject(err);
        URL.revokeObjectURL(img.src);
      }
      img.src = URL.createObjectURL(file);
    });
  };

  const processFiles = async (files: FileList) => {
    if (!files || files.length === 0) return;

    const newImages: UploadedImage[] = [...images];
    
    for (let i = 0; i < files.length; i++) {
        if (newImages.length >= 3) break;
        const file = files[i];
        if (file.type.startsWith('image/')) {
            try {
                const [base64Result, dimensions] = await Promise.all([
                    toBase64(file),
                    getDimensions(file)
                ]);

                newImages.push({
                    base64: (base64Result as string).split(',')[1],
                    mimeType: file.type,
                    name: file.name,
                    width: dimensions.width,
                    height: dimensions.height,
                });
            } catch (error) {
                console.error("Error processing file:", file.name, error);
            }
        }
    }
    onImagesChange(newImages);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
        await processFiles(event.target.files);
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    onImagesChange(images.filter((_, index) => index !== indexToRemove));
  };
  
  const handleStyleCheckChange = (index: number) => {
    const newIndices = styleReferenceIndices.includes(index)
        ? styleReferenceIndices.filter(i => i !== index)
        : [...styleReferenceIndices, index];
    onStyleReferenceChange(newIndices);
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };
  
  // --- Drag and Drop Handlers ---
  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
        setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation(); // This is necessary to allow dropping
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        await processFiles(e.dataTransfer.files);
        e.dataTransfer.clearData();
    }
  };

  return (
    <div 
      className="w-full"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
    >
        <label className="block text-lg font-semibold mb-2 text-brand-light">
            アップロード画像 (0〜3枚)
        </label>
        <div className={`grid grid-cols-3 gap-4 p-2 rounded-lg border-2 border-dashed transition-all duration-300 ${isDragging ? 'border-brand-neon bg-brand-neon/10' : 'border-transparent'}`}>
            {images.map((image, index) => (
                <div key={index}>
                    <div className="relative group aspect-square rounded-lg overflow-hidden border-2 border-brand-gray-light">
                        <div className="absolute top-1 left-1 bg-black bg-opacity-70 text-white font-bold text-lg px-2.5 py-1 rounded-md z-10 select-none">
                            {String.fromCharCode(65 + index)}
                        </div>
                        <img
                            src={`data:${image.mimeType};base64,${image.base64}`}
                            alt={image.name}
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all duration-300 flex items-center justify-center">
                            <button
                                onClick={() => handleRemoveImage(index)}
                                className="text-white bg-red-600 rounded-full h-8 w-8 flex items-center justify-center opacity-0 group-hover:opacity-100 transform scale-50 group-hover:scale-100 transition-all duration-300"
                                aria-label={`Remove image ${String.fromCharCode(65 + index)}`}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                    </div>
                    {images.length > 1 && (
                         <div className="mt-2 text-center text-sm">
                            <input
                                type="checkbox"
                                id={`style-ref-${index}`}
                                className="form-checkbox h-4 w-4 rounded bg-brand-gray-light border-brand-gray-light text-brand-neon focus:ring-brand-neon"
                                checked={styleReferenceIndices.includes(index)}
                                onChange={() => handleStyleCheckChange(index)}
                            />
                            <label htmlFor={`style-ref-${index}`} className="ml-2 text-brand-light select-none">
                                スタイル参考
                            </label>
                        </div>
                    )}
                </div>
            ))}
            
            {images.length < 3 && (
                <button
                    onClick={triggerFileInput}
                    className={`aspect-square rounded-lg border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center ${isDragging ? 'border-brand-neon text-brand-neon' : 'border-brand-gray-light text-gray-400 hover:border-brand-neon hover:text-brand-neon'}`}
                    type="button"
                >
                    {isDragging ? (
                        <span className="text-lg font-semibold text-center p-2">ここにファイルをドロップ</span>
                    ) : (
                        <>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 4v16m8-8H4" />
                            </svg>
                            <span className="text-sm mt-2">画像を追加</span>
                        </>
                    )}
                </button>
            )}

            <input
                type="file"
                ref={fileInputRef}
                multiple
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
            />
        </div>
    </div>
  );
};

export default ImageUploader;