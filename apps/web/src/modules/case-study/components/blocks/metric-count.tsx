"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { formatMetricValue, parseMetricValue } from "./metric-value";

/** How long a figure takes to count up. */
const DURATION_MS = 900;

/**
 * A metric's value. A number that is still below the fold when the page opens counts up from zero
 * the first time it scrolls into view, once; a value with no single number, a figure already in
 * view, and every figure under reduced motion or without JavaScript show the stored value as it
 * is. Assistive technology always reads the stored value, never the count.
 */
export function MetricCount({ value }: { readonly value: string }) {
  const metric = useMemo(() => parseMetricValue(value), [value]);
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const [current, setCurrent] = useState<number | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (metric === null || reduced || element === null) return;
    let frame = 0;
    let armed = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry === undefined) return;
      if (!armed) {
        // The first report says where the figure stands when the page opens: in view, it stays.
        armed = true;
        if (entry.isIntersecting) {
          observer.disconnect();
          return;
        }
        setCurrent(0);
        return;
      }
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min((now - start) / DURATION_MS, 1);
        const eased = 1 - (1 - progress) ** 3;
        if (progress < 1) {
          setCurrent(metric.target * eased);
          frame = requestAnimationFrame(step);
        } else {
          setCurrent(null);
        }
      };
      frame = requestAnimationFrame(step);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      setCurrent(null);
    };
  }, [metric, reduced]);

  if (metric === null || current === null) {
    return <span ref={ref}>{value}</span>;
  }
  return (
    <span ref={ref} className="relative inline-block">
      <span className="sr-only">{value}</span>
      {/* The stored value, invisible, holds the figure's width while the count changes. */}
      <span aria-hidden="true" className="invisible">
        {value}
      </span>
      <span aria-hidden="true" data-counting="" className="absolute inset-0 whitespace-nowrap">
        {formatMetricValue(metric, current)}
      </span>
    </span>
  );
}
