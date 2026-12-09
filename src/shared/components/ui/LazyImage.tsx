import React, { useState } from 'react';
import { recordMetric } from '../../lib/performance.ts';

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
  return (
    <div className={`${placeholderClassName} relative overflow-hidden bg-subtle`}>
      {failed || !currentSrc ? <span role="img" aria-label={alt || 'Ảnh không có'} className="absolute inset-0 grid place-items-center text-xs text-muted">Không có ảnh</span> :
        <img {...props} src={currentSrc} srcSet={useFallback ? undefined : srcSet} alt={alt} loading={loading} decoding={decoding} fetchPriority={fetchPriority ?? (loading === 'lazy' ? 'low' : 'auto')}
          className={`absolute inset-0 h-full w-full ${className}`}
          onLoad={(event) => { if (useFallback) recordMetric('poster.fallback_success',1,'count'); onLoad?.(event); }} onError={(event) => {
            if (!useFallback && fallbackSrc && (fallbackSrc !== src || Boolean(srcSet))) {
              setUseFallback(true);
              return;
            }
            recordMetric('poster.error',1,'count');
            setFailed(true);
            onError?.(event);
          }} />}
    </div>
  );
};
const LazyImage: React.FC<LazyImageProps> = (props) => <ImageContent key={JSON.stringify([props.src, props.srcSet, props.fallbackSrc])} {...props} />;
export default LazyImage;
