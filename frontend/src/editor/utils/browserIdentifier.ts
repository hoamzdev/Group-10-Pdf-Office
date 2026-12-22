

import { generateId } from "@editor/utils/generateId";

const BROWSER_ID_KEY = "hvh_browser_id";

export function getBrowserId(): string {
  try {
    
    let browserId = localStorage.getItem(BROWSER_ID_KEY);

    if (!browserId) {
      
      browserId = generateUUID();
      localStorage.setItem(BROWSER_ID_KEY, browserId);
    }

    return browserId;
  } catch (error) {
    
    console.warn("localStorage unavailable, using session-based ID", error);
    return `session_${generateUUID()}`;
  }
}

function generateUUID(): string {
  return generateId();
}
