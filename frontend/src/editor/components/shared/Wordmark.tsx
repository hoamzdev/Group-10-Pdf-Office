import React from "react";
import { useLogoAssets } from "@editor/hooks/useLogoAssets";

interface WordmarkProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  alt?: string;
  muted?: boolean;
}

export function Wordmark({ alt = "", ...props }: WordmarkProps) {
  const { wordmark } = useLogoAssets();
  return <img src={wordmark.white} alt={alt} {...props} />;
}
