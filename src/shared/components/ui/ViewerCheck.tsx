import { useState } from 'react';
import { checkViewer } from '../../lib/viewerCheck.ts';
import { deviceKind } from '../../lib/deviceProfile.ts';

export default function ViewerCheck() {
  const [result,setResult] = useState<ReturnType<typeof checkViewer> | null>(null);
  return <details className="mt-3 rounded border border-border p-3 text-sm">
    <summary className="cursor-pointer min-h-8">Kiểm tra thiết bị và kết nối</summary>
    <p className="my-2 text-muted">Chế độ khách, không cần tài khoản. Kiểm tra chạy trên thiết bị, không xác minh danh tính.</p>
    <button type="button" className="min-h-11 rounded bg-input px-3" onClick={()=>setResult(checkViewer())}>Kiểm tra ngay</button>
    {result && <div role="status" className="mt-2 space-y-1">
      <p>Thiết bị: {deviceKind}</p><p>HTTPS: {result.secure?'Có':'Không'}</p><p>Kết nối: {result.online?'Đang online (chưa kiểm tra máy chủ)':'Offline'}</p>
      <p>HLS native: {result.nativeHls?'Hỗ trợ':'Không'}</p><p>MSE: {result.mse?'Hỗ trợ':'Không'}</p><p>MP4 H.264: {result.mp4?'Hỗ trợ':'Không'}</p>
    </div>}
  </details>;
}
