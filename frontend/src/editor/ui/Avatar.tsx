import { useEffect, useState } from "react";
import "@editor/ui/Avatar.css";

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";
export type AvatarTone =
  | "blue"
  | "purple"
  | "green"
  | "amber"
  | "red"
  | "neutral";

export interface AvatarProps {
  
  src?: string;
  
  name: string | undefined;
  size?: AvatarSize;
  
  tone?: AvatarTone;
  
  onClick?: () => void;
  ariaLabel?: string;
  
  ariaCurrent?: "page" | "true";
  className?: string;
}

function avatarInitials(name: string | undefined | null): string {

  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";

  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({
  src,
  name,
  size = "md",
  tone = "blue",
  onClick,
  ariaLabel,
  ariaCurrent,
  className,
}: AvatarProps) {

  const [srcFailed, setSrcFailed] = useState(false);
  useEffect(() => setSrcFailed(false), [src]);
  const showImage = Boolean(src) && !srcFailed;

  const classes = [
    "sui-avatar",
    `sui-avatar--${size}`,

    showImage ? "sui-avatar--image" : `sui-avatar--${tone}`,
    onClick ? "sui-avatar--interactive" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = showImage ? (
    <img
      src={src}
      alt={ariaLabel ?? name}
      className="sui-avatar__img"
      referrerPolicy="no-referrer"
      onError={() => setSrcFailed(true)}
    />
  ) : (
    <span className="sui-avatar__initials" aria-hidden>
      {avatarInitials(name)}
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={classes}
        onClick={onClick}
        aria-label={ariaLabel ?? name}
        aria-current={ariaCurrent}
      >
        {content}
      </button>
    );
  }
  return (
    <span className={classes} role="img" aria-label={ariaLabel ?? name}>
      {content}
    </span>
  );
}
