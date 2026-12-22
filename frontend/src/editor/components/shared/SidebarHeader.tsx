import { Logo } from "@editor/ui/Logo";

export interface SidebarHeaderProps {
  className?: string;
}

export function SidebarHeader({ className }: SidebarHeaderProps) {
  return (
    <div className={`file-sidebar-header${className ? ` ${className}` : ""}`}>
      <Logo variant="textOnly" textHeight="1.3rem" />
    </div>
  );
}
