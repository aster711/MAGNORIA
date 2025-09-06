import { GoogleGenAI, Modality, GenerateContentResponse, Part, Type } from "@google/genai";
import { UploadedImage, GeneratedContent } from '../types';
import { getApiKey } from './apiKeyService';

let ai: GoogleGenAI | null = null;
let currentApiKey: string | null = null;

const getAiClient = (): GoogleGenAI => {
    const apiKey = getApiKey();
    if (!apiKey) {
        throw new Error("APIキーが設定されていません。入力フィールドにAPIキーを入力して保存してください。");
    }

    // If client exists and the key hasn't changed, return the existing client.
    if (ai && apiKey === currentApiKey) {
        return ai;
    }

    // Otherwise, create a new client.
    currentApiKey = apiKey;
    ai = new GoogleGenAI({ apiKey: currentApiKey });
    return ai;
};


// Define aspect ratio type to be shared
type AspectRatio = 'none' | '1:1' | '16:9' | '9:16';


const fileToGenerativePart = (image: UploadedImage): Part => {
  return {
    inlineData: {
      data: image.base64,
      mimeType: image.mimeType,
    },
  };
};

// For image editing when images are provided
const generateWithNanoBanana = async (
  prompt: string,
  images: UploadedImage[],
  aspectRatio: AspectRatio,
  mask: UploadedImage | null,
  styleReferenceIndices: number[],
  numberOfImages: number
): Promise<GeneratedContent[]> => {
    const ai = getAiClient();
    const parts: Part[] = [];

    // Add mask first if it exists, instructing the model how to use it
    if (mask) {
        parts.push({ text: "これは編集領域を指定するマスク画像です。白い部分だけを変更してください。" });
        parts.push(fileToGenerativePart(mask));
    }

    // Label each image as A, B, C for the model
    images.forEach((image, index) => {
        const label = String.fromCharCode(65 + index); // A, B, C
        parts.push({ text: `画像 ${label}:` });
        parts.push(fileToGenerativePart(image));
    });
    
    let enhancedPrompt = prompt;

    // Add style reference instructions
    if (styleReferenceIndices.length > 0) {
        const styleLabels = styleReferenceIndices.map(i => String.fromCharCode(65 + i)).join('と');
        const styleInstruction = `\n\n重要: 画像${styleLabels}の絵柄、塗り方、絵のタッチを強く参考にして画像を生成してください。`;
        enhancedPrompt += styleInstruction;
    }

    // If a mask is provided, add specific instructions to the prompt
    if (mask) {
        enhancedPrompt = `${enhancedPrompt}\n\n重要: 提供されたマスク画像を使用して、画像Aの白い部分のみを変更してください。マスクされていない黒い部分は絶対に元のまま維持してください。`;
    }

    // Conditionally append the aspect ratio instruction to the user's prompt
    if (aspectRatio !== 'none') {
        const instruction = `\n\n重要: 出力画像の縦横比(アスペクト比)を${aspectRatio}にしてください。これは厳密な指示です。この比率に合わせるために、必要に応じて画像の周囲に自然な背景や要素を描き足す（アウトペインティング）か、または画像を部分的に切り取る（クロッピング）することで構図を調整してください。主要な被写体は歪めないようにしてください。`;
        enhancedPrompt += instruction;
    } else if (images.length > 0 && images[0].width && images[0].height) {
        // When 'none', strictly use Image A's aspect ratio.
        const imageA = images[0];
        const instruction = `\n\n最重要: 出力画像の縦横比(アスペクト比)は、入力された画像Aと厳密に同じにしてください。画像Aの寸法は ${imageA.width}px x ${imageA.height}px です。この比率を絶対に変更しないでください。`;
        enhancedPrompt += instruction;
    }


    parts.push({ text: enhancedPrompt });
    
    const generationPromises = Array.from({ length: numberOfImages }).map(() => 
        ai.models.generateContent({
            model: 'gemini-2.5-flash-image-preview',
            contents: {
                parts: parts,
            },
            config: {
                responseModalities: [Modality.IMAGE, Modality.TEXT],
            },
        })
    );

    const responses = await Promise.all(generationPromises);
    
    const results: GeneratedContent[] = [];

    for (const response of responses) {
        // Check for safety ratings / blocks first
        if (response.promptFeedback?.blockReason) {
            throw new Error(`生成がブロックされました: ${response.promptFeedback.blockReason}。プロンプトや画像を変更して再度お試しください。`);
        }
        
        const result: GeneratedContent = { imageUrl: null, text: null };

        if (response.candidates && response.candidates.length > 0) {
          for (const part of response.candidates[0].content.parts) {
            if (part.text) {
              result.text = part.text;
            } else if (part.inlineData) {
              result.imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            }
          }
        }
        
        if (!result.imageUrl) {
            console.error("Full API Response:", JSON.stringify(response, null, 2));
            throw new Error("APIが画像を返しませんでした。プロンプトを調整するか、別の画像を試してください。安全性フィルターによってブロックされた可能性があります。");
        }

        results.push(result);
    }

    return results;
};

// For pure image generation when no images are provided
const generateWithImagen = async (
  prompt: string,
  aspectRatio: '1:1' | '16:9' | '9:16', // 'none' is not a valid option here
  numberOfImages: number
): Promise<GeneratedContent[]> => {
    const ai = getAiClient();
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt,
        config: {
          numberOfImages: numberOfImages,
          outputMimeType: 'image/png',
          aspectRatio: aspectRatio,
        },
    });
    
    if (response.generatedImages && response.generatedImages.length > 0) {
        return response.generatedImages.map(img => {
            const base64ImageBytes: string = img.image.imageBytes;
            const imageUrl = `data:image/png;base64,${base64ImageBytes}`;
            return { imageUrl, text: null };
        });
    }
    
    console.error("Full API Response:", JSON.stringify(response, null, 2));
    throw new Error("APIが画像を返しませんでした。プロンプトを調整してください。安全性フィルターによってブロックされた可能性があります。");
};


// Orchestrator function to decide which model to use
export const generateContentService = async (
  prompt: string,
  images: UploadedImage[],
  aspectRatio: AspectRatio,
  mask: UploadedImage | null,
  styleReferenceIndices: number[],
  numberOfImages: number,
): Promise<GeneratedContent[]> => {
  try {
    if (images.length > 0) {
      return await generateWithNanoBanana(prompt, images, aspectRatio, mask, styleReferenceIndices, numberOfImages);
    } else {
      if (aspectRatio === 'none') {
        // This should be caught by UI, but as a safeguard:
        throw new Error("画像をアップロードせずに「変更無」のアスペクト比を選択することはできません。");
      }
      if (!prompt) {
        // This should be caught by UI, but as a safeguard:
        throw new Error("プロンプトを入力して画像を生成してください。");
      }
      return await generateWithImagen(prompt, aspectRatio, numberOfImages);
    }
  } catch (error) {
    console.error("Error generating content:", error);
    if (error instanceof Error) {
        throw new Error(`画像の生成に失敗しました: ${error.message}`);
    }
    throw new Error("画像の生成中に不明なエラーが発生しました。");
  }
};

/**
 * Analyzes a prompt to find words that might have caused a safety block.
 * @param prompt The prompt that was blocked.
 * @returns A promise that resolves to an array of potentially problematic words.
 */
export const analyzePromptSafety = async (prompt: string): Promise<string[]> => {
    if (!prompt) return [];
    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `以下の文章は安全性フィルターによってブロックされました。原因と思われる単語やフレーズを特定し、問題のある部分のみを抽出して、JSONの文字列配列として返してください。解説やその他のテキストは一切含めないでください。\n\n文章: "${prompt}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              violations: {
                type: Type.ARRAY,
                items: { 
                    type: Type.STRING,
                    description: "A word or phrase that likely violated the safety policy."
                }
              }
            }
          }
        }
      });
      // The response.text should be a JSON string.
      const jsonResponse = JSON.parse(response.text);
      return jsonResponse.violations || [];
    } catch (e) {
      console.error("Error analyzing prompt safety:", e);
      // Return empty array if analysis fails, so we don't block the user.
      return []; 
    }
  };