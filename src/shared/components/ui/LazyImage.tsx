import React, { useEffect, useRef, useState } from 'react';
import { recordMetric } from '../../lib/performance.ts';
import { deviceKind, constrainedDevice } from '../../lib/deviceProfile.ts';
import { posterObservationMargin } from '../../lib/imageLoadPolicy.ts';

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  placeholderClassName?: string;
  fallbackSrc?: string;
}

const ImageContent: React.FC<LazyImageProps> = ({
  src, srcSet, fallbackSrc, alt, className = '', placeholderClassName = '', loading = 'lazy',
  onError, onLoad, decoding = 'async', fetchPriority, ...props
}) => {
  const [failed, setFailed] = useState(false);
  const [useFallback, setUseFallback] = useState(!src && Boolean(fallbackSrc));
  const currentSrc = useFallback ? fallbackSrc : src;
  const container = useRef<HTMLDivElement>(null);
  const margin = posterObservationMargin(deviceKind, constrainedDevice, loading);
  const [admitted, setAdmitted] = useState(() => !margin || typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (!margin || admitted || !container.current) return;
    if (typeof IntersectionObserver === 'undefined') { setAdmitted(true); return; }
    let observer: IntersectionObserver | undefined;
    try {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) { setAdmitted(true); observer?.disconnect(); }
      }, { rootMargin: margin });
      observer.observe(container.current);
    } catch { setAdmitted(true); }
    return () => observer?.disconnect();
  }, [margin, admitted]);
  return (
    <div ref={container} className={`${placeholderClassName} relative overflow-hidden bg-subtle`}>
      {failed || !currentSrc ? <span role="img" aria-label={alt || 'Ảnh không có'} className="absolute inset-0 grid place-items-center text-xs text-muted">Không có ảnh</span> :
        (!margin || admitted) ? <img {...props} src={currentSrc} srcSet={useFallback ? undefined : srcSet} alt={alt} loading={loading} decoding={decoding} fetchPriority={fetchPriority ?? (loading === 'lazy' ? 'low' : 'auto')}
          className={`absolute inset-0 h-full w-full ${className}`}
          onLoad={(event) => { if (useFallback) recordMetric('poster.fallback_success',1,'count'); onLoad?.(event); }} onError={(event) => {
            if (!useFallback && fallbackSrc && (fallbackSrc !== src || Boolean(srcSet))) {
              setUseFallback(true);
              return;
            }
            recordMetric('poster.error',1,'count');
            setFailed(true);
            onError?.(event);
          }} /> : null}
    </div>
  );
};
const LazyImage: React.FC<LazyImageProps> = (props) => <ImageContent key={JSON.stringify([props.src, props.srcSet, props.fallbackSrc])} {...props} />;
export default LazyImage;
