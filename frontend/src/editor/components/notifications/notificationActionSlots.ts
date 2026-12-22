import type {
  NotificationActionOffer,
  NotificationActionSlot,
} from "@editor/services/notifications";

const SLOT_RANK: Record<NotificationActionSlot, number> = {
  RESOLUTION: 0,
  SECONDARY: 1,
  OVERFLOW: 2,
};

export interface PromotedActions {
  
  primary: NotificationActionOffer | null;
  
  secondary: NotificationActionOffer | null;
  
  overflow: NotificationActionOffer[];
  
  withheldReasonKey: string | null;
}

export function promoteActions(
  offers: readonly NotificationActionOffer[],
  canRenderClientAction: (offer: NotificationActionOffer) => boolean,
  knowsAction: (offer: NotificationActionOffer) => boolean,
): PromotedActions {
  const ranked = offers
    .map((offer, declaredAt) => ({ offer, declaredAt }))
    // Slot first, then declaration order, so two actions in one slot keep the server's ranking.
    .sort(
      (a, b) =>
        SLOT_RANK[a.offer.slot] - SLOT_RANK[b.offer.slot] ||
        a.declaredAt - b.declaredAt,
    )
    .map(({ offer }) => offer);

  const withheldReasonKey =
    ranked.find(
      (offer) =>
        !offer.enabled && offer.disabledReasonKey && knowsAction(offer),
    )?.disabledReasonKey ?? null;

  const renderable = ranked.filter(
    (offer) => offer.enabled && canRenderClientAction(offer),
  );

  const [primary, next, ...rest] = renderable;
  if (!primary)
    return { primary: null, secondary: null, overflow: [], withheldReasonKey };

  const secondary = next?.slot === "SECONDARY" ? next : null;

  return {
    primary,
    secondary,
    overflow: secondary ? rest : next ? [next, ...rest] : rest,
    withheldReasonKey,
  };
}
