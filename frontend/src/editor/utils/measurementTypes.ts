
export interface PagePoint {
  pageIndex: number;
  x: number;
  y: number;
}

export interface MeasureScale {
  factor: number; 
  ratio: number | null; 
  unit: string; 
}

export type MeasureScaleLike = MeasureScale;

export interface CalibrationMetadata {
  pdfDistancePts: number; 
  realDistance: number; 
  scale: MeasureScale; 
  timestamp: string; 
  unitUsed: string; 
}

export interface Measurement {
  id: string;
  start: PagePoint;
  end: PagePoint;
}

export interface ViewportScale {
  bbox: [number, number, number, number] | null; 
  scale: MeasureScale;
}

export interface PageScaleInfo {
  viewports: ViewportScale[];
  pageHeight: number; 
}

export type PageMeasureScales = Map<number, PageScaleInfo>;
