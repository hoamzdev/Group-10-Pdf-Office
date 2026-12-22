

export function isSpecialClick(e: React.MouseEvent): boolean {
  return e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1;
}

export function handleUnlessSpecialClick(
  e: React.MouseEvent,
  handleClick: () => void,
): boolean {
  if (isSpecialClick(e)) {
    return true; 
  }

  e.preventDefault();
  handleClick();
  return false;
}
