export type PixelCrop = {
  x: number;
  y: number;
  width: number;
  height: number;
};

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to load this image for editing."));
    image.src = source;
  });
}

function rotatedBounds(width: number, height: number, rotation: number) {
  const radians = (rotation * Math.PI) / 180;
  return {
    width: Math.abs(Math.cos(radians) * width) + Math.abs(Math.sin(radians) * height),
    height: Math.abs(Math.sin(radians) * width) + Math.abs(Math.cos(radians) * height),
  };
}

export async function cropImageToWebp({
  source,
  crop,
  rotation,
  outputWidth,
  outputHeight,
}: {
  source: string;
  crop: PixelCrop;
  rotation: number;
  outputWidth: number;
  outputHeight: number;
}): Promise<Blob> {
  const image = await loadImage(source);
  const bounds = rotatedBounds(image.width, image.height, rotation);
  const rotationCanvas = document.createElement("canvas");
  rotationCanvas.width = Math.ceil(bounds.width);
  rotationCanvas.height = Math.ceil(bounds.height);
  const rotationContext = rotationCanvas.getContext("2d");
  if (!rotationContext) throw new Error("Image editing is not supported by this browser.");

  rotationContext.translate(rotationCanvas.width / 2, rotationCanvas.height / 2);
  rotationContext.rotate((rotation * Math.PI) / 180);
  rotationContext.drawImage(image, -image.width / 2, -image.height / 2);

  const outputCanvas = document.createElement("canvas");
  outputCanvas.width = outputWidth;
  outputCanvas.height = outputHeight;
  const outputContext = outputCanvas.getContext("2d");
  if (!outputContext) throw new Error("Image editing is not supported by this browser.");
  outputContext.drawImage(rotationCanvas, crop.x, crop.y, crop.width, crop.height, 0, 0, outputWidth, outputHeight);

  return new Promise((resolve, reject) => {
    outputCanvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Unable to create the edited image."));
    }, "image/webp", 0.92);
  });
}