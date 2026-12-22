import { useMediaQuery } from "@mantine/hooks";

export const useIsMobile = (): boolean => {
  return useMediaQuery("(max-width: 1024px)") ?? false;
};

export const useIsPhone = (): boolean => {
  return useMediaQuery("(max-width: 768px)") ?? false;
};

export const useIsTouch = (): boolean => {
  return useMediaQuery("(pointer: coarse)") ?? false;
};
