import { useState } from 'react';
import { checkViewer } from '../../lib/viewerCheck.ts';
import { deviceKind, devicePlatform, constrainedDevice, deviceProfile } from '../../lib/deviceProfile.ts';
import { performanceSnapshot } from '../../lib/performance.ts';

export default function ViewerCheck() {
  const [result,setResult] = useState<ReturnType<typeof checkViewer> | null>(null);
  const [report, setReport] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  function capture() {
    setReport(JSON.stringify({ profile: deviceKind, platform: devicePlatform, constrainedDevice, limits: deviceProfile, build: import.meta.env.MODE, viewport: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio }, ...performanceSnapshot() }, null, 2));
    setCopyStatus('');
  }
  return <details className="mt-3 rounded border border-border p-3 text-sm">
    <summary className="cursor-pointer min-h-8">Kiểm tra thiết bị và kết nối</summary>
    <p className="my-2 text-muted">Chế độ khách, không cần tài khoản. Kiểm tra chạy trên thiết bị, không xác minh danh tính.</p>
    <button type="button" className="min-h-11 rounded bg-input px-3" onClick={()=>setResult(checkViewer())}>Kiểm tra ngay</button>
    <button type="button" className="ml-2 min-h-11 rounded bg-input px-3" onClick={capture}>Đo hiệu năng</button>
    {report && <div className="mt-3 space-y-2"><p className="text-muted">Báo cáo tại thiết bị, không gửi lên máy chủ. Số liệu iframe Google Drive không đo được trực tiếp.</p><textarea aria-label="Báo cáo hiệu năng" className="h-40 w-full rounded border border-border bg-input p-2 font-mono text-xs" readOnly value={report} onFocus={event => event.currentTarget.select()} /><button type="button" className="min-h-11 rounded bg-input px-3" onClick={async () => { try { await navigator.clipboard.writeText(report); setCopyStatus('Đã sao chép'); } catch { setCopyStatus('Chọn và sao chép nội dung trong ô báo cáo'); } }}>Sao chép báo cáo</button><p role="status">{copyStatus}</p></div>}
    {result && <div role="status" className="mt-2 space-y-1">
      <p>Thiết bị: {deviceKind}</p><p>HTTPS: {result.secure?'Có':'Không'}</p><p>Kết nối: {result.online?'Đang online (chưa kiểm tra máy chủ)':'Offline'}</p>
      <p>HLS native: {result.nativeHls?'Hỗ trợ':'Không'}</p><p>MSE: {result.mse?'Hỗ trợ':'Không'}</p><p>MP4 H.264: {result.mp4?'Hỗ trợ':'Không'}</p>
    </div>}
  </details>;
}
