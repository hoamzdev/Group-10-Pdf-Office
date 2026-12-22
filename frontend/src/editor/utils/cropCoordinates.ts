

export interface PDFBounds {
  
  actualWidth: number;
  
  actualHeight: number;
  
  thumbnailWidth: number;
  
  thumbnailHeight: number;
  
  offsetX: number;
  
  offsetY: number;
  
  scale: number;
}

export interface Rectangle {
  
  x: number;
  
  y: number;
  
  width: number;
  
  height: number;
}

export function isRectangle(value: unknown): value is Rectangle {
  if (value === null || typeof value !== "object") return false;

  const r = value as Record<string, unknown>;
  const isNum = (n: unknown): n is number =>
    typeof n === "number" && Number.isFinite(n);

  return (
    isNum(r.x) &&
    isNum(r.y) &&
    isNum(r.width) &&
    isNum(r.height) &&
    r.width >= 0 &&
    r.height >= 0
  );
}

export const calculatePDFBounds = (
  actualPDFWidth: number,
  actualPDFHeight: number,
  containerWidth: number,
  containerHeight: number,
): PDFBounds => {
  
  const scaleX = containerWidth / actualPDFWidth;
  const scaleY = containerHeight / actualPDFHeight;
  const scale = Math.min(scaleX, scaleY);

  const thumbnailWidth = actualPDFWidth * scale;
  const thumbnailHeight = actualPDFHeight * scale;

  const offsetX = (containerWidth - thumbnailWidth) / 2;
  const offsetY = (containerHeight - thumbnailHeight) / 2;

  return {
    actualWidth: actualPDFWidth,
    actualHeight: actualPDFHeight,
    thumbnailWidth,
    thumbnailHeight,
    offsetX,
    offsetY,
    scale,
  };
};

export const domToPDFCoordinates = (
  domRect: Rectangle,
  pdfBounds: PDFBounds,
): Rectangle => {
  
  const thumbX = domRect.x - pdfBounds.offsetX;
  const thumbY = domRect.y - pdfBounds.offsetY;

  const pdfX = thumbX / pdfBounds.scale;
  const pdfY =
    pdfBounds.actualHeight - (thumbY + domRect.height) / pdfBounds.scale;
  const pdfWidth = domRect.width / pdfBounds.scale;
  const pdfHeight = domRect.height / pdfBounds.scale;

  return {
    x: pdfX,
    y: pdfY,
    width: pdfWidth,
    height: pdfHeight,
  };
};

export const pdfToDOMCoordinates = (
  cropArea: Rectangle,
  pdfBounds: PDFBounds,
): Rectangle => {
  
  const thumbX = cropArea.x * pdfBounds.scale;
  const thumbY =
    (pdfBounds.actualHeight - cropArea.y - cropArea.height) * pdfBounds.scale;
  const thumbWidth = cropArea.width * pdfBounds.scale;
  const thumbHeight = cropArea.height * pdfBounds.scale;

  return {
    x: thumbX + pdfBounds.offsetX,
    y: thumbY + pdfBounds.offsetY,
    width: thumbWidth,
    height: thumbHeight,
  };
};

export const constrainCropAreaToPDF = (
  cropArea: Rectangle,
  pdfBounds: PDFBounds,
): Rectangle => {
  
  const maxX = Math.max(0, pdfBounds.actualWidth - cropArea.width);
  const maxY = Math.max(0, pdfBounds.actualHeight - cropArea.height);

  return {
    x: Math.max(0, Math.min(cropArea.x, maxX)),
    y: Math.max(0, Math.min(cropArea.y, maxY)),
    width: Math.min(
      cropArea.width,
      pdfBounds.actualWidth - Math.max(0, cropArea.x),
    ),
    height: Math.min(
      cropArea.height,
      pdfBounds.actualHeight - Math.max(0, cropArea.y),
    ),
  };
};

export const constrainDOMRectToThumbnail = (
  domRect: Rectangle,
  pdfBounds: PDFBounds,
): Rectangle => {
  const thumbnailLeft = pdfBounds.offsetX;
  const thumbnailTop = pdfBounds.offsetY;
  const thumbnailRight = pdfBounds.offsetX + pdfBounds.thumbnailWidth;
  const thumbnailBottom = pdfBounds.offsetY + pdfBounds.thumbnailHeight;

  const maxX = Math.max(thumbnailLeft, thumbnailRight - domRect.width);
  const maxY = Math.max(thumbnailTop, thumbnailBottom - domRect.height);

  const constrainedX = Math.max(thumbnailLeft, Math.min(domRect.x, maxX));
  const constrainedY = Math.max(thumbnailTop, Math.min(domRect.y, maxY));

  const maxWidth = thumbnailRight - constrainedX;
  const maxHeight = thumbnailBottom - constrainedY;

  return {
    x: constrainedX,
    y: constrainedY,
    width: Math.min(domRect.width, maxWidth),
    height: Math.min(domRect.height, maxHeight),
  };
};

export const isPointInThumbnail = (
  x: number,
  y: number,
  pdfBounds: PDFBounds,
): boolean => {
  return (
    x >= pdfBounds.offsetX &&
    x <= pdfBounds.offsetX + pdfBounds.thumbnailWidth &&
    y >= pdfBounds.offsetY &&
    y <= pdfBounds.offsetY + pdfBounds.thumbnailHeight
  );
};

export const createDefaultCropArea = (pdfBounds: PDFBounds): Rectangle => {
  const insetX = pdfBounds.actualWidth * 0.1;
  const insetY = pdfBounds.actualHeight * 0.1;
  return {
    x: Math.round(insetX * 10) / 10,
    y: Math.round(insetY * 10) / 10,
    width: Math.round((pdfBounds.actualWidth - insetX * 2) * 10) / 10,
    height: Math.round((pdfBounds.actualHeight - insetY * 2) * 10) / 10,
  };
};

export const createFullPDFCropArea = (pdfBounds: PDFBounds): Rectangle => {
  return {
    x: 0,
    y: 0,
    width: pdfBounds.actualWidth,
    height: pdfBounds.actualHeight,
  };
};

export const roundCropArea = (cropArea: Rectangle): Rectangle => {
  return {
    x: Math.round(cropArea.x * 10) / 10,
    y: Math.round(cropArea.y * 10) / 10,
    width: Math.round(cropArea.width * 10) / 10,
    height: Math.round(cropArea.height * 10) / 10,
  };
};
