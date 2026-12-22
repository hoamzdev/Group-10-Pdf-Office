

export interface PickedDirectory {
  
  path: string;
  
  name: string;
}

export const canPickDirectory = false;

export async function pickDirectory(): Promise<PickedDirectory | null> {
  return null;
}
