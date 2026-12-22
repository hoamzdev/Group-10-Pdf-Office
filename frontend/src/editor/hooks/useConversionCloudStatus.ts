
export interface ConversionStatus {
  availability: Record<string, boolean>; 
  cloudStatus: Record<string, boolean>; 
  localOnly: Record<string, boolean>; 
}

export function useConversionCloudStatus(): ConversionStatus {
  return {
    availability: {},
    cloudStatus: {},
    localOnly: {},
  }; 
}
