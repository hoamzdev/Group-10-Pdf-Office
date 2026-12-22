import React from "react";
import { privateContentClassName } from "@editor/components/shared/privateContentClassName";

interface PrivateContentProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: React.ReactNode;
  
  enabled?: boolean;
}

export const PrivateContent: React.FC<PrivateContentProps> = ({
  children,
  enabled = true,
  className = "",
  style,
  ...props
}) => {
  if (!enabled) return <>{children}</>;

  const combinedClassName = className
    ? `${privateContentClassName} ${className}`
    : privateContentClassName;
  const combinedStyle = { display: "contents" as const, ...style };

  return (
    <span className={combinedClassName} style={combinedStyle} {...props}>
      {children}
    </span>
  );
};
