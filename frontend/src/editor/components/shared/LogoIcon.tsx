import React from "react";
import { useLogoPath } from "@editor/hooks/useLogoPath";

interface LogoIconProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  alt?: string;
}

export function LogoIcon({ alt = "", ...props }: LogoIconProps) {
  const logoPaths = useLogoPath();
  return <img src={logoPaths.dark} alt={alt} {...props} />;
}
