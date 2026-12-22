import SuperSearch from "@editor/components/shared/superSearch/SuperSearch";
import { useEditorSearchScopes } from "@editor/hooks/useSuperSearch";
import "@editor/components/shared/WorkbenchFloatingSearch.css";

export default function WorkbenchFloatingSearch() {
  const scopes = useEditorSearchScopes();
  return (
    <div className="workbench-floating-search">
      <SuperSearch scopes={scopes} />
    </div>
  );
}
