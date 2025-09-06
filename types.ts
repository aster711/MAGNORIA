export interface UploadedImage {
  base64: string;
  mimeType: string;
  name: string;
  width?: number;
  height?: number;
}

export interface GeneratedContent {
  imageUrl: string | null;
  text: string | null;
}
