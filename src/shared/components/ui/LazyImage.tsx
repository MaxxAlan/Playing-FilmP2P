import React, { useState } from 'react';

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  placeholderClassName?: string;
}

const LazyImage: React.FC<LazyImageProps> = ({
  src,
  alt,
  className,
  placeholderClassName,
  onLoad,
  onError,
  ...props
}) => {
  const [failedSrc, setFailedSrc] = useState<string | undefined>();
  const failed = !src || failedSrc === src;

  return (
    <div className={`${placeholderClassName ?? ''} relative bg-subtle overflow-hidden`}>
      {failed ? (
        <span role="img" aria-label={alt || 'Không có ảnh'} className="absolute inset-0 flex items-center justify-center p-2 text-center text-xs opacity-60">
          {alt || 'Không có ảnh'}
        </span>
      ) : (
        <img
          loading="lazy"
          decoding="async"
          {...props}
          key={src}
          src={src}
          alt={alt}
          className={`absolute top-0 left-0 w-full h-full ${className ?? ''}`}
          onLoad={onLoad}
          onError={(event) => {
            setFailedSrc(src);
            onError?.(event);
          }}
        />
      )}
    </div>
  );
};

export default LazyImage;
