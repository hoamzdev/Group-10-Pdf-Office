

import { FileId } from "@editor/types/fileContext";

export function isValidFileId(id: string): id is FileId {
  
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}
