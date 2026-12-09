import React, { useState } from 'react';

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  placeholderClassName?: string;
}

const ImageContent: React.FC<LazyImageProps> = ({
  src, alt, className = '', placeholderClassName = '', loading = 'lazy',
  onError, onLoad, decoding = 'async', ...props
}) => {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`${placeholderClassName} relative overflow-hidden bg-subtle`}>
      {failed || !src ? <span role="img" aria-label={alt || 'Ảnh không có'} className="absolute inset-0 grid place-items-center text-xs text-muted">Không có ảnh</span> :
        <img {...props} src={src} alt={alt} loading={loading} decoding={decoding}
          className={`absolute inset-0 h-full w-full ${className}`}
          onLoad={onLoad} onError={(event) => { setFailed(true); onError?.(event); }} />}
    </div>
  );
};
const LazyImage: React.FC<LazyImageProps> = (props) => <ImageContent key={props.src} {...props} />;
export default LazyImage;
