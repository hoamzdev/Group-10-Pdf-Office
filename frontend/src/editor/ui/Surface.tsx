import { forwardRef, type HTMLAttributes } from "react";
import "@editor/ui/Surface.css";

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  
  as?: "div" | "section" | "article" | "aside";
  
  raised?: boolean;
}

export const Surface = forwardRef<HTMLDivElement, SurfaceProps>(
  function Surface(
    { as: Component = "div", raised = false, className, children, ...rest },
    ref,
  ) {
    return (
      <Component
        ref={ref}
        className={[
          "sui-surface",
          raised ? "sui-surface--raised" : "",
          className ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
        {...rest}
      >
        {children}
      </Component>
    );
  },
);
