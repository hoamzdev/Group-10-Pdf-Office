import { forwardRef, type HTMLAttributes } from "react";
import "@editor/ui/NavSurface.css";

export interface NavSurfaceProps extends HTMLAttributes<HTMLDivElement> {
  
  as?: "div" | "section" | "aside" | "nav";
}

export const NavSurface = forwardRef<HTMLDivElement, NavSurfaceProps>(
  function NavSurface(
    { as: Component = "div", className, children, ...rest },
    ref,
  ) {
    return (
      <Component
        ref={ref}
        className={["sui-nav-surface", className ?? ""]
          .filter(Boolean)
          .join(" ")}
        {...rest}
      >
        {children}
      </Component>
    );
  },
);
