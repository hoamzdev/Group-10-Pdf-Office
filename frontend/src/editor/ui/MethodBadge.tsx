import "@editor/ui/MethodBadge.css";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface MethodBadgeProps {
  method: HttpMethod;
  className?: string;
}

export function MethodBadge({ method, className }: MethodBadgeProps) {
  return (
    <span
      className={[
        "sui-method",
        `sui-method--${method.toLowerCase()}`,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {method}
    </span>
  );
}
