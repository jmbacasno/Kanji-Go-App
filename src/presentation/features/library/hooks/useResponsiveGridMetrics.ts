import { useCallback, useEffect, useState } from 'react';

export interface ResponsiveGridMetrics {
  setContainerEl: (el: HTMLDivElement | null) => void;
  columns: number;
  gap: number;
  tileHeight: number;
  scrollMargin: number;
}

const MIN_DESKTOP_TILE_WIDTH = 116;
const MAX_DESKTOP_COLUMNS = 8;
const MIN_COLUMNS = 4;

function computeLayout(containerWidth: number, viewportWidth: number) {
  const isSm = viewportWidth >= 640;
  const isMd = viewportWidth >= 768;
  const gap = isSm ? 12 : 8;
  const columns = isMd
    ? Math.min(
        MAX_DESKTOP_COLUMNS,
        Math.max(
          MIN_COLUMNS,
          Math.floor((containerWidth + gap) / (MIN_DESKTOP_TILE_WIDTH + gap))
        )
      )
    : MIN_COLUMNS;
  const tileWidth = Math.max(
    64,
    (containerWidth - gap * (columns - 1)) / columns
  );
  // 11:12 portrait aspect ratio (width : height)
  const tileHeight = Math.round(tileWidth * (12 / 11));

  return { columns, gap, tileHeight };
}

export function useResponsiveGridMetrics(
  layoutSignal: string | number = ''
): ResponsiveGridMetrics {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [metrics, setMetrics] = useState(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const approxContainer = vw >= 768 ? Math.max(320, vw - 304) : Math.max(280, vw - 32);
    return {
      ...computeLayout(approxContainer, vw),
      scrollMargin: 0,
    };
  });

  const setContainerEl = useCallback((el: HTMLDivElement | null) => {
    setElement(el);
  }, []);

  const measure = useCallback(() => {
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const layout = computeLayout(rect.width, window.innerWidth);
    const scrollMargin = Math.max(0, Math.round(rect.top + window.scrollY));
    setMetrics((prev) =>
      prev.columns === layout.columns &&
      prev.gap === layout.gap &&
      prev.tileHeight === layout.tileHeight &&
      prev.scrollMargin === scrollMargin
        ? prev
        : { ...layout, scrollMargin }
    );
  }, [element]);

  useEffect(() => {
    if (!element) return;

    const rafId = window.requestAnimationFrame(() => {
      measure();
    });

    const resizeObserver = new ResizeObserver(() => {
      measure();
    });
    resizeObserver.observe(element);
    if (element.parentElement) {
      resizeObserver.observe(element.parentElement);
    }

    const handleResize = () => {
      measure();
    };
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [element, measure, layoutSignal]);

  return {
    setContainerEl,
    columns: metrics.columns,
    gap: metrics.gap,
    tileHeight: metrics.tileHeight,
    scrollMargin: metrics.scrollMargin,
  };
}
