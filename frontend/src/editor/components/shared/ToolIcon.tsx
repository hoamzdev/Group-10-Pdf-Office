import React from "react";

interface ToolIconProps {
  icon: React.ReactNode;
  opacity?: number;
  color?: string;
  marginRight?: string;
}

export const ToolIcon: React.FC<ToolIconProps> = ({
  icon,
  opacity = 1,
  color = "var(--c-text)",
  marginRight = "0.5rem",
}) => {
  return (
    <div
      className="tool-button-icon"
      style={{
        color,
        marginRight,
        transform: "scale(0.8)",
        transformOrigin: "center",
        opacity,
      }}
    >
      {icon}
    </div>
  );
};
