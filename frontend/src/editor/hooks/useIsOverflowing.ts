import * as React from "react";

export const useIsOverflowing = (
  ref: React.RefObject<HTMLElement | null>,
  callback?: (isOverflow: boolean) => void,
) => {
  
  const [isOverflow, setIsOverflow] = React.useState<boolean | undefined>(
    undefined,
  );

  React.useLayoutEffect(() => {
    const { current } = ref;

    const trigger = () => {
      if (!current) return;

      const hasOverflow = current.scrollHeight > current.clientHeight;
      setIsOverflow(hasOverflow);

      if (callback) callback(hasOverflow);
    };

    if (current) {
      
      if ("ResizeObserver" in window) {
        const resizeObserver = new ResizeObserver(trigger);
        resizeObserver.observe(current);

        return () => {
          resizeObserver.disconnect();
        };
      }

      setTimeout(trigger, 0);
    }
  }, [callback, ref]);

  return isOverflow;
};
