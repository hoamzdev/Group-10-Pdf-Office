export const validatePageNumbers = (pageNumbers: string): boolean => {
  if (!pageNumbers.trim()) return false;

  const normalized = pageNumbers.replace(/\s*,\s*/g, ",").replace(/\s+/g, "");
  const parts = normalized.split(",");

  const allToken = /^all$/i; 
  const singlePageRegex = /^[1-9]\d*$/; 
  const rangeRegex = /^[1-9]\d*-(?:[1-9]\d*)?$/; 
  const mathRegex = /^(?=.*n)[0-9n+\-*/() ]+$/; 

  return parts.every((part) => {
    if (!part) return false;
    return (
      allToken.test(part) ||
      singlePageRegex.test(part) ||
      rangeRegex.test(part) ||
      mathRegex.test(part)
    );
  });
};
