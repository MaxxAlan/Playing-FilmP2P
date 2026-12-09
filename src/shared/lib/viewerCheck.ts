export interface ViewerCheck {
  secure: boolean;
  online: boolean;
  nativeHls: boolean;
  mse: boolean;
  mp4: boolean;
}
export function checkViewer(): ViewerCheck {
  const video = document.createElement('video');
  return {
    secure: window.isSecureContext,
    online: navigator.onLine,
    nativeHls: Boolean(video.canPlayType('application/vnd.apple.mpegurl')),
    mse: typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported('video/mp4; codecs="avc1.42E01E"'),
    mp4: Boolean(video.canPlayType('video/mp4; codecs="avc1.42E01E"')),
  };
}
