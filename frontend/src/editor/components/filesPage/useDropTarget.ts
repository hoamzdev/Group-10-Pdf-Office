

import {
  DragEventHandler,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

interface UseDropTargetOptions {
  
  dragType: string;
  
  onDrop: (event: React.DragEvent<HTMLElement>) => void;
  
  dropEffect?: DataTransfer["dropEffect"];
  
  disabled?: boolean;
}

export interface DropTargetBinding {
  
  handlers: {
    onDragEnter: DragEventHandler<HTMLElement>;
    onDragOver: DragEventHandler<HTMLElement>;
    onDragLeave: DragEventHandler<HTMLElement>;
    onDrop: DragEventHandler<HTMLElement>;
  };
  
  isOver: boolean;
}

export function useDropTarget({
  dragType,
  onDrop,
  dropEffect = "move",
  disabled,
}: UseDropTargetOptions): DropTargetBinding {
  const [isOver, setIsOver] = useState(false);
  const counter = useRef(0);

  useEffect(
    () => () => {
      counter.current = 0;
    },
    [],
  );

  const accepts = useCallback(
    (e: React.DragEvent<HTMLElement>) =>
      e.dataTransfer.types.includes(dragType),
    [dragType],
  );

  const handleDragEnter = useCallback<DragEventHandler<HTMLElement>>(
    (e) => {
      if (disabled || !accepts(e)) return;
      e.preventDefault();
      counter.current += 1;
      if (!isOver) setIsOver(true);
    },
    [accepts, disabled, isOver],
  );

  const handleDragOver = useCallback<DragEventHandler<HTMLElement>>(
    (e) => {
      if (disabled || !accepts(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = dropEffect;
      if (!isOver) setIsOver(true);
    },
    [accepts, disabled, dropEffect, isOver],
  );

  const handleDragLeave = useCallback<DragEventHandler<HTMLElement>>(
    (e) => {
      if (disabled || !accepts(e)) return;
      counter.current -= 1;
      if (counter.current <= 0) {
        counter.current = 0;
        setIsOver(false);
      }
    },
    [accepts, disabled],
  );

  const handleDrop = useCallback<DragEventHandler<HTMLElement>>(
    (e) => {
      if (disabled || !accepts(e)) return;
      e.preventDefault();
      counter.current = 0;
      setIsOver(false);
      onDrop(e);
    },
    [accepts, disabled, onDrop],
  );

  return {
    handlers: {
      onDragEnter: handleDragEnter,
      onDragOver: handleDragOver,
      onDragLeave: handleDragLeave,
      onDrop: handleDrop,
    },
    isOver,
  };
}
