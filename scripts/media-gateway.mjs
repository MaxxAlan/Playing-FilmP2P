import { createSegmentCache } from './gateway-segment-cache.mjs';
import { createGatewayMetrics } from './gateway-metrics.mjs';
import { createServer, request, Agent } from 'node:http';
import { request as secureRequest, Agent as SecureAgent } from 'node:https';
const upstreams = (process.env.MEDIA_UPSTREAMS || 'http://127.0.0.1:8081,http://127.0.0.1:8082').split(',').map(value => new URL(value.trim()));
if (upstreams.some(url => !['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) || new Set(upstreams.map(u=>u.origin)).size!==upstreams.length) throw new Error('Invalid or duplicate upstream origin');
function positive(name, fallback, max) {
  const n=Number(process.env[name]??fallback);
  if(!Number.isInteger(n)||n<1||n>max)throw new Error('Invalid '+name);
  return n;
}
const socketLimit=positive('MEDIA_MAX_SOCKETS',64,1024);
const reserved=Number(process.env.MEDIA_LIGHT_RESERVED ?? Math.floor(socketLimit/8));
if(!Number.isInteger(reserved)||reserved<0||reserved>=socketLimit)throw new Error('Invalid MEDIA_LIGHT_RESERVED');
const cooldown=positive('MEDIA_COOLDOWN_MS',10000,600000);
const timeout=positive('MEDIA_CONNECT_TIMEOUT_MS',1500,120000);
const bodyTimeout=positive('MEDIA_BODY_IDLE_TIMEOUT_MS',30000,600000);
const cors=process.env.MEDIA_CORS_ORIGIN||'*';
const options={keepAlive:true,maxSockets:socketLimit,maxFreeSockets:Math.min(8,socketLimit),timeout:30000};
const agents={http:new Agent(options),https:new SecureAgent(options)};
const activeCount=upstreams.map(()=>0), unavailableUntil=upstreams.map(()=>0);
const reportMs=Number(process.env.MEDIA_METRICS_INTERVAL_MS ?? 0);
if(!Number.isInteger(reportMs)||reportMs<0||reportMs>3600000||(reportMs>0&&reportMs<1000))throw new Error('Invalid MEDIA_METRICS_INTERVAL_MS');
const metrics=createGatewayMetrics(upstreams.length,reportMs);
const byteBalance=process.env.MEDIA_BALANCE_BYTES ?? '0';
if(!['0','1'].includes(byteBalance))throw new Error('Invalid MEDIA_BALANCE_BYTES');
const recentBytes=upstreams.map(()=>0);
let lastDecay=performance.now();
function decayBytes(){
  const now=performance.now(),factor=2**(-(now-lastDecay)/10000);
  for(let i=0;i<recentBytes.length;i++)recentBytes[i]*=factor;
  lastDecay=now;
}
const cacheMiB=Number(process.env.MEDIA_GATEWAY_CACHE_MIB??0);
if(!Number.isInteger(cacheMiB)||cacheMiB<0||cacheMiB>128)throw Error('Invalid MEDIA_GATEWAY_CACHE_MIB');
const hitLimit=positive('MEDIA_GATEWAY_CACHE_HITS',256,2048);
const segments=createSegmentCache(cacheMiB*1024*1024);
const coalesce=process.env.MEDIA_GATEWAY_COALESCE??'0';
if(!['0','1'].includes(coalesce))throw Error('Invalid MEDIA_GATEWAY_COALESCE');
const pending=new Map();
let waiting=0;
let activeHits=0;
let cursor=0;
const forward=['range','if-range','if-none-match','if-modified-since','accept-encoding','origin','access-control-request-method','access-control-request-headers'];
const responseHeaders=['content-type','content-length','content-range','content-encoding','accept-ranges','etag','last-modified','cache-control','vary','access-control-allow-origin','access-control-allow-methods','access-control-allow-headers','access-control-expose-headers','timing-allow-origin','x-content-type-options'];
const server=createServer((req,res)=>{
  if(!['GET','HEAD','OPTIONS'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD, OPTIONS'});res.end();return;}
  if(!req.url?.startsWith('/')||req.url.startsWith('//')){res.writeHead(400);res.end();return;}
  metrics.request();
  // Preserve capacity for navigation assets while long video requests occupy sockets.
  const light=req.method!=='GET'||/\.(?:webp|avif|jpe?g|png|json|m3u8|vtt)(?:\?|$)/i.test(req.url);
  const requestLimit=light?socketLimit:socketLimit-reserved;
  const first=cursor++%upstreams.length, tried=new Set();
  let cancel=()=>{};
  res.once('close',()=>cancel());
  const unavailable=()=>{
    if(res.destroyed||res.headersSent)return;
    metrics.busy();
    res.writeHead(503,{'Retry-After':'2','Cache-Control':'no-store','Content-Type':'text/plain','Access-Control-Allow-Origin':cors,'Access-Control-Expose-Headers':'Retry-After'});res.end('Media origins busy or unavailable');
  };
  const cacheable=segments.eligible(req);
  function serveHit(hit){
    if(res.destroyed)return;
    if(activeHits>=hitLimit){unavailable();return;}
    activeHits++;
    res.once('close',()=>activeHits--);
    res.writeHead(200,{...Object.fromEntries(responseHeaders.filter(k=>hit.headers[k]!==undefined).map(k=>[k,hit.headers[k]])),'X-Media-Origin':'cache','X-Media-Cache':'HIT'});
    res.end(hit.data);
  }
  const hit=cacheable&&segments.get(req.url);
  if(hit){serveHit(hit);return;}
  let group;
  function settleGroup(){
    if(!group||pending.get(req.url)!==group)return;
    pending.delete(req.url);
    for(const done of group)done();
  }
  if(cacheable&&coalesce==='1'){
    const existing=pending.get(req.url);
    if(existing){
      if(waiting>=2048){unavailable();return;}
      waiting++;
      let timer;
      const cleanup=()=>{if(!existing.delete(done))return false;waiting--;clearTimeout(timer);res.off('close',cleanup);return true;};
      const done=()=>{if(!cleanup()||res.destroyed)return;const value=segments.get(req.url);if(value)serveHit(value);else next();};
      existing.add(done);res.once('close',cleanup);
      timer=setTimeout(()=>{if(cleanup())unavailable();},1000);
      return;
    }
    if(pending.size<8){group=new Set();pending.set(req.url,group);res.once('close',settleGroup);}
  }
  function next(){
    if(res.destroyed)return;
    const order=upstreams.map((_,offset)=>(first+offset)%upstreams.length).filter(i=>!tried.has(i));
    const healthy=order.filter(i=>unavailableUntil[i]<=Date.now());
    const eligible=(healthy.length?healthy:order).filter(i=>activeCount[i]<requestLimit);
    if(!eligible.length){unavailable();return;}
    // Prefer the least busy healthy origin, with round robin ties.
    if(byteBalance==='1')decayBytes();
    const index=eligible.reduce((best,i)=>activeCount[i]<activeCount[best] || (byteBalance==='1' && activeCount[i]===activeCount[best] && recentBytes[i]<recentBytes[best])?i:best);
    tried.add(index);activeCount[index]++;metrics.attempt(index,activeCount[index]);
    const began=performance.now();
    const origin=upstreams[index];
    const headers=Object.fromEntries(forward.filter(k=>req.headers[k]!==undefined).map(k=>[k,req.headers[k]]));
    let released=false,settled=false,streaming=false,incoming,timer,call;
    const release=()=>{if(!released){released=true;activeCount[index]--;metrics.release(index,activeCount[index]);}};
    cancel=()=>{settled=true;clearTimeout(timer);release();if(!res.writableFinished){call?.destroy();incoming?.destroy();}};
    function retry(mark=true){
      if(settled)return;
      settled=true;clearTimeout(timer);release();
      metrics.retry(index);
      if(mark)unavailableUntil[index]=Date.now()+cooldown;
      call?.destroy();incoming?.destroy();
      if(!res.destroyed)next();
    }
    const transport=origin.protocol==='https:'?secureRequest:request;
    call=transport(origin,{path:req.url,method:req.method,headers,agent:origin.protocol==='https:'?agents.https:agents.http},up=>{
      incoming=up;clearTimeout(timer);
      if(settled||res.destroyed){up.destroy();release();return;}
      metrics.headers(index,performance.now()-began);
      const status=up.statusCode??502;
      if(status>=500){retry();return;}
      if(status===404&&order.some(i=>i!==index&&!tried.has(i)&&activeCount[i]<requestLimit&&unavailableUntil[i]<=Date.now())){retry(false);return;}
      settled=true;streaming=true;unavailableUntil[index]=0;
      const out=Object.fromEntries(responseHeaders.filter(k=>up.headers[k]!==undefined).map(k=>[k,up.headers[k]]));
      res.writeHead(status,{...out,'X-Media-Origin':String(index+1)});
      const capture=cacheable&&status===200?segments.capture(req.url,up.headers):null;
      if(capture){up.on('data',chunk=>capture.write(chunk));up.once('end',()=>{capture.end();settleGroup();});up.once('close',()=>{capture.abort();settleGroup();});}
      else settleGroup();
      let bytes=0;
      if(reportMs || byteBalance==='1') {
        up.on('data',chunk=>{bytes+=chunk.length;});
        if(reportMs)res.once('finish',()=>metrics.finish(index,bytes));
        if(byteBalance==='1')up.once('close',()=>{decayBytes();recentBytes[index]+=bytes;});
      }
      up.once('end',release);up.once('close',release);
      up.once('error',()=>{release();res.destroy();});
      up.setTimeout(bodyTimeout,()=>{
        // Headers are committed: never concatenate bytes from another origin.
        // A paused upstream can be caused by a blocked downstream socket,
        // not an unhealthy origin. Close the slow transfer without quarantining it.
        const blocked=res.writableNeedDrain || up.isPaused();
        metrics.timeout(index,blocked);
        if (!blocked) unavailableUntil[index]=Date.now()+cooldown;
        release();up.destroy();res.destroy();
      });
      up.pipe(res);
    });
    timer=setTimeout(()=>retry(),timeout);
    call.on('error',()=>{if(!settled)retry();else if(streaming&&!res.writableFinished){release();res.destroy();}});
    call.end();
  }
  next();
});
server.on('close',()=>{metrics.close();agents.http.destroy();agents.https.destroy();});
server.listen(Number(process.env.MEDIA_GATEWAY_PORT || 8080),process.env.MEDIA_HOST || '127.0.0.1',()=>console.log(server.address()));
