import { useState, useEffect, useRef, useCallback } from 'react';

const PAGE_SIZE = 24;

export const useInfiniteScroll = <T>(items: T[]) => {
  const [visibleItems, setVisibleItems] = useState<T[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  // FIX: Initialize useRef with null to provide an argument and ensure it's a mutable ref.
  const observer = useRef<IntersectionObserver | null>(null);

  // Reset when the source item list changes (e.g., due to filtering)
  useEffect(() => {
    const initialItems = items.slice(0, PAGE_SIZE);
    setVisibleItems(initialItems);
    setHasMore(items.length > PAGE_SIZE);
    setIsLoading(false); // Ensure loading is reset on filter change
  }, [items]);

  const loadMore = useCallback(() => {
    if (isLoading || !hasMore) return;

    setIsLoading(true);
    // Simulate network delay for better UX, otherwise state change might be too fast to see loader
    setTimeout(() => {
      setVisibleItems((prevItems) => {
        const nextCount = Math.min(prevItems.length + PAGE_SIZE, items.length);
        const newItems = items.slice(0, nextCount);
        setHasMore(newItems.length < items.length);
        setIsLoading(false);
        return newItems;
      });
    }, 300);
  }, [items, hasMore, isLoading]);

  const lastElementRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (isLoading) return;
      if (observer.current) observer.current.disconnect();

      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore) {
          loadMore();
        }
      });

      if (node) observer.current.observe(node);
    },
    [isLoading, hasMore, loadMore],
  );

  return { visibleItems, lastElementRef, hasMore, isLoading };
};
