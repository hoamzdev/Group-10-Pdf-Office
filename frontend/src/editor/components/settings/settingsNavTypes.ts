import type { ReactNode } from "react";
import type {
  ConfigNavSection,
  NavKey,
} from "@editor/components/shared/config/types";

export interface SettingsNav {
  sections: ConfigNavSection[];
  
  overlay?: ReactNode;
  
  aliases?: Partial<Record<string, NavKey>>;
  
  pending?: boolean;
}
