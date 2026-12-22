import { privateContentClassName } from "@editor/components/shared/privateContentClassName";

export function privateClassNameIf(
  isPrivate: boolean | undefined,
  className: string,
): string {
  return isPrivate ? `${className} ${privateContentClassName}` : className;
}
