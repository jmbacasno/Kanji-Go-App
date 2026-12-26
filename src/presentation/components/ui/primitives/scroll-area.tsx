import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type Ref,
} from 'react';
import { cn } from '@/presentation/utils/cn';

export type ScrollAreaOrientation = 'vertical' | 'horizontal' | 'both';

export interface ScrollAreaProps extends ComponentProps<'div'> {
  orientation?: ScrollAreaOrientation;
  viewportClassName?: string;
  viewportRef?: Ref<HTMLDivElement>;
  viewportProps?: Omit<ComponentProps<'div'>, 'className' | 'ref' | 'children'>;
  showScrollBar?: boolean;
}

export interface ScrollBarProps extends ComponentProps<'div'> {
  orientation?: 'vertical' | 'horizontal';
}

function setRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (!ref) return;
  if (typeof ref === 'function') ref(value);
  else (ref as { current: T | null }).current = value;
}

function ScrollBar({
  className,
  orientation = 'vertical',
  ...props
}: ScrollBarProps) {
  return (
    <div
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation}
      aria-hidden="true"
      className={cn(
        'pointer-events-none flex touch-none select-none p-px transition-opacity',
        orientation === 'vertical'
          ? 'h-full w-2.5 border-l border-l-transparent'
          : 'h-2.5 w-full flex-col border-t border-t-transparent',
        className
      )}
      {...props}
    />
  );
}

function ScrollArea({
  className,
  children,
  orientation = 'vertical',
  viewportClassName,
  viewportRef,
  viewportProps,
  showScrollBar = true,
  ...props
}: ScrollAreaProps) {
  const internalViewportRef = useRef<HTMLDivElement | null>(null);
  const [thumbMetrics, setThumbMetrics] = useState({
    showV: false,
    showH: false,
    vHeight: 0,
    vTop: 0,
    hWidth: 0,
    hLeft: 0,
  });

  const handleViewportRef = useCallback(
    (node: HTMLDivElement | null) => {
      internalViewportRef.current = node;
      setRef(viewportRef, node);
    },
    [viewportRef]
  );

  const updateThumbs = useCallback(() => {
    const el = internalViewportRef.current;
    if (!el || !showScrollBar) return;

    const canScrollV =
      (orientation === 'vertical' || orientation === 'both') &&
      el.scrollHeight > el.clientHeight + 1;
    const canScrollH =
      (orientation === 'horizontal' || orientation === 'both') &&
      el.scrollWidth > el.clientWidth + 1;

    const vTrack = el.clientHeight - 4;
    const vHeight = canScrollV
      ? Math.max(24, (el.clientHeight / el.scrollHeight) * vTrack)
      : 0;
    const vMaxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const vTop = canScrollV
      ? 2 + (el.scrollTop / vMaxScroll) * Math.max(0, vTrack - vHeight)
      : 0;

    const hTrack = el.clientWidth - 4;
    const hWidth = canScrollH
      ? Math.max(24, (el.clientWidth / el.scrollWidth) * hTrack)
      : 0;
    const hMaxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    const hLeft = canScrollH
      ? 2 + (el.scrollLeft / hMaxScroll) * Math.max(0, hTrack - hWidth)
      : 0;

    setThumbMetrics((prev) =>
      prev.showV === canScrollV &&
      prev.showH === canScrollH &&
      Math.abs(prev.vHeight - vHeight) < 0.5 &&
      Math.abs(prev.vTop - vTop) < 0.5 &&
      Math.abs(prev.hWidth - hWidth) < 0.5 &&
      Math.abs(prev.hLeft - hLeft) < 0.5
        ? prev
        : {
            showV: canScrollV,
            showH: canScrollH,
            vHeight,
            vTop,
            hWidth,
            hLeft,
          }
    );
  }, [orientation, showScrollBar]);

  useEffect(() => {
    const el = internalViewportRef.current;
    if (!el || !showScrollBar) return;

    const rafId = window.requestAnimationFrame(updateThumbs);
    const resizeObserver = new ResizeObserver(updateThumbs);
    resizeObserver.observe(el);
    if (el.firstElementChild) {
      resizeObserver.observe(el.firstElementChild);
    }

    el.addEventListener('scroll', updateThumbs, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      el.removeEventListener('scroll', updateThumbs);
    };
  }, [updateThumbs, showScrollBar, children]);

  const overflowClass =
    orientation === 'horizontal'
      ? 'overflow-x-auto overflow-y-hidden'
      : orientation === 'both'
        ? 'overflow-auto'
        : 'overflow-y-auto overflow-x-hidden';

  return (
    <div
      data-slot="scroll-area"
      className={cn('group/scroll-area relative min-w-0', className)}
      {...props}
    >
      <div
        ref={handleViewportRef}
        data-slot="scroll-area-viewport"
        className={cn(
          'size-full rounded-[inherit] outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:ring-[3px] focus-visible:ring-ring/50',
          overflowClass,
          viewportClassName
        )}
        {...viewportProps}
      >
        {children}
      </div>

      {showScrollBar && thumbMetrics.showV && (
        <ScrollBar
          orientation="vertical"
          className="absolute right-0 top-0 bottom-0 opacity-60 group-hover/scroll-area:opacity-100"
        >
          <div
            data-slot="scroll-area-thumb"
            className="relative w-1.5 rounded-full bg-border mx-auto"
            style={{
              height: `${thumbMetrics.vHeight}px`,
              transform: `translateY(${thumbMetrics.vTop}px)`,
            }}
          />
        </ScrollBar>
      )}

      {showScrollBar && thumbMetrics.showH && (
        <ScrollBar
          orientation="horizontal"
          className="absolute left-0 right-0 bottom-0 opacity-60 group-hover/scroll-area:opacity-100"
        >
          <div
            data-slot="scroll-area-thumb"
            className="relative h-1.5 rounded-full bg-border my-auto"
            style={{
              width: `${thumbMetrics.hWidth}px`,
              transform: `translateX(${thumbMetrics.hLeft}px)`,
            }}
          />
        </ScrollBar>
      )}
    </div>
  );
}

export { ScrollArea, ScrollBar };
