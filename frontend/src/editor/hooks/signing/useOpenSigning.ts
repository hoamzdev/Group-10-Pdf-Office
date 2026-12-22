import { useNavigate } from "react-router-dom";
import { useNavigationActions } from "@editor/contexts/NavigationContext";
import {
  requestSigningIntent,
  type SigningIntent,
} from "@editor/utils/pendingSigningIntent";

export function useOpenSigning() {
  const navigate = useNavigate();
  const { actions } = useNavigationActions();
  return (intent: SigningIntent) =>
    actions.requestNavigation(() => {
      requestSigningIntent(intent);
      navigate("/shared-sign");
    });
}
