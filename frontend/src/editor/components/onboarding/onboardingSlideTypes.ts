import type { SlideConfig } from "@editor/types/types";
import type { ButtonAccent } from "@editor/ui/Button";

export interface OSOption {
  label: string;
  url: string;
  value: string;
}

export interface ButtonDefinition<Action extends string, State> {
  key: string;
  type: "button" | "icon";
  label?: string;
  icon?: "chevron-left";
  variant?: "primary" | "secondary" | "default";
  
  accent?: ButtonAccent;
  group: "left" | "right";
  action: Action;
  disabledWhen?: (state: State) => boolean;
}

export interface HeroDefinition<Hero extends string> {
  type: Hero;
}

export interface SlideDefinition<
  Id extends string,
  Action extends string,
  State,
  Hero extends string,
  Params,
> {
  id: Id;
  createSlide: (params: Params) => SlideConfig;
  hero: HeroDefinition<Hero>;
  buttons: ButtonDefinition<Action, State>[];
}

export interface FlowStep<Id extends string, Ctx> {
  id: Id;
  
  when: (ctx: Ctx) => boolean;
}

export function resolveFlowIds<Id extends string, Ctx>(
  steps: FlowStep<Id, Ctx>[],
  ctx: Ctx,
): Id[] {
  return steps.filter((step) => step.when(ctx)).map((step) => step.id);
}
