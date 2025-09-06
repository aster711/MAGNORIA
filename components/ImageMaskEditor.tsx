import React, { useRef, useEffect, useState } from 'react';
import { UploadedImage } from '../types';

interface ImageMaskEditorProps {
  image: UploadedImage;
  onClose: () => void;
  onSave: (maskBase64: string) => void;
}

const ImageMaskEditor: React.FC<ImageMaskEditorProps> = ({ image, onClose, onSave }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const imageCanvasRef = useRef<HTMLCanvasElement>(null);
    const drawingCanvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [lastPos, setLastPos] = useState<{ x: number; y: number } | null>(null);
    const [tool, setTool] = useState<'pen' | 'eraser'>('pen');

    // --- Canvas Setup and Image Drawing ---
    useEffect(() => {
        const imageCanvas = imageCanvasRef.current;
        const drawingCanvas = drawingCanvasRef.current;
        const container = containerRef.current;
        if (!imageCanvas || !drawingCanvas || !container) return;

        const img = new Image();
        img.src = `data:${image.mimeType};base64,${image.base64}`;
        img.onload = () => {
            const containerWidth = container.clientWidth;
            const containerHeight = container.clientHeight;
            const scale = Math.min(containerWidth / img.width, containerHeight / img.height, 1);
            
            const canvasWidth = img.width * scale;
            const canvasHeight = img.height * scale;

            [imageCanvas, drawingCanvas].forEach(canvas => {
                canvas.width = canvasWidth;
                canvas.height = canvasHeight;
            });
            
            const ctx = imageCanvas.getContext('2d');
            if (ctx) {
                ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
            }
        };
    }, [image]);

    const getCoords = (e: React.MouseEvent | React.TouchEvent) => {
        const canvas = drawingCanvasRef.current;
        if (!canvas) return null;
        const rect = canvas.getBoundingClientRect();
        let clientX, clientY;
        if ('touches' in e) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
        return {
            x: clientX - rect.left,
            y: clientY - rect.top
        };
    }

    const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
        const coords = getCoords(e);
        if(coords) {
            setIsDrawing(true);
            setLastPos(coords);
        }
    };
    
    const draw = (e: React.MouseEvent | React.TouchEvent) => {
        if (!isDrawing) return;
        e.preventDefault();
        const canvas = drawingCanvasRef.current;
        const ctx = canvas?.getContext('2d');
        const currentPos = getCoords(e);
        if (!ctx || !currentPos || !lastPos) return;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if(tool === 'pen') {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = "rgba(57, 255, 20, 0.7)"; // brand-neon with alpha
            ctx.lineWidth = 30;
        } else { // eraser
            ctx.globalCompositeOperation = 'destination-out';
            ctx.lineWidth = 40;
        }
        
        ctx.beginPath();
        ctx.moveTo(lastPos.x, lastPos.y);
        ctx.lineTo(currentPos.x, currentPos.y);
        ctx.stroke();

        setLastPos(currentPos);
    };

    const stopDrawing = () => {
        setIsDrawing(false);
        setLastPos(null);
    };

    const clearDrawing = () => {
        const canvas = drawingCanvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (ctx && canvas) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    };

    const handleSave = () => {
        const drawingCanvas = drawingCanvasRef.current;
        if (!drawingCanvas) return;
        
        const img = new Image();
        img.src = `data:${image.mimeType};base64,${image.base64}`;
        img.onload = () => {
            // Create a new canvas with the original image dimensions
            const maskCanvas = document.createElement('canvas');
            maskCanvas.width = img.width;
            maskCanvas.height = img.height;
            const ctx = maskCanvas.getContext('2d');
            if (!ctx) return;
    
            // Fill background with black (area to keep)
            ctx.fillStyle = 'black';
            ctx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
    
            // Draw the user's drawing in white (area to change)
            // We need to scale the drawing from the display canvas to the original image size
            const scaleX = img.width / drawingCanvas.width;
            const scaleY = img.height / drawingCanvas.height;
            ctx.scale(scaleX, scaleY);
            ctx.drawImage(drawingCanvas, 0, 0);
            
            // Because the drawing stroke was semi-transparent, we need to make it fully opaque white.
            const imageData = ctx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
                // If there's any alpha value from the drawing, make it fully white.
                if (data[i + 3] > 0) {
                    data[i] = 255;     // R
                    data[i + 1] = 255; // G
                    data[i + 2] = 255; // B
                    data[i + 3] = 255; // A
                }
            }
            ctx.putImageData(imageData, 0, 0);

            onSave(maskCanvas.toDataURL('image/png'));
        }
    };

    return (
        <div className="fixed inset-0 bg-brand-dark bg-opacity-90 flex flex-col items-center justify-center z-50 p-4">
            <div className="flex-shrink-0 text-center mb-4 text-white">
                <h2 className="text-2xl font-bold text-brand-neon">変更部分を指定</h2>
                <p>変更したい部分をなぞってください</p>
            </div>
            <div 
                ref={containerRef}
                className="relative flex-grow w-full max-w-4xl flex items-center justify-center min-h-0"
            >
                 <canvas ref={imageCanvasRef} className="absolute rounded-lg shadow-lg" />
                 <canvas
                    ref={drawingCanvasRef}
                    className="absolute cursor-crosshair rounded-lg"
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                />
            </div>
            <div className="flex-shrink-0 flex items-center justify-between mt-4 w-full max-w-4xl">
                 <div className="flex items-center gap-4">
                     <div className="flex rounded-lg bg-brand-gray-light p-1">
                        <button
                            onClick={() => setTool('pen')}
                            className={`px-3 py-1 text-sm rounded-md transition-colors ${tool === 'pen' ? 'bg-brand-neon text-brand-dark font-bold' : 'text-brand-light'}`}
                        >
                            ペン
                        </button>
                        <button
                            onClick={() => setTool('eraser')}
                            className={`px-3 py-1 text-sm rounded-md transition-colors ${tool === 'eraser' ? 'bg-brand-neon text-brand-dark font-bold' : 'text-brand-light'}`}
                        >
                            消しゴム
                        </button>
                    </div>
                    <button
                        onClick={clearDrawing}
                        className="px-6 py-2 rounded-lg font-semibold transition-all duration-200 bg-brand-gray-light text-brand-light hover:bg-yellow-500/50"
                    >
                        クリア
                    </button>
                </div>
                <div className="flex gap-4">
                    <button
                        onClick={onClose}
                        className="px-6 py-2 rounded-lg font-semibold transition-all duration-200 bg-brand-gray-light text-brand-light hover:bg-red-500/50"
                    >
                        キャンセル
                    </button>
                    <button
                        onClick={handleSave}
                        className="px-8 py-2 rounded-lg font-bold transition-all duration-200 bg-brand-neon text-brand-dark hover:bg-white hover:shadow-neon"
                    >
                        保存
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ImageMaskEditor;