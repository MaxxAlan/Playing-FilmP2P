import { createServer, request, Agent } from 'node:http';
import { request as secureRequest, Agent as SecureAgent } from 'node:https';

const upstreams = (process.env.MEDIA_UPSTREAMS || 'http://127.0.0.1:8081,http://127.0.0.1:8082').split(',').map(value => new URL(value.trim()));
if (upstreams.some(url => !['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash)) throw new Error('Invalid upstream origin');
const socketLimit = Number(process.env.MEDIA_MAX_SOCKETS || 64);
if (!Number.isInteger(socketLimit) || socketLimit < 1 || socketLimit > 1024) throw new Error('Invalid MEDIA_MAX_SOCKETS');
const options = {keepAlive: true, maxSockets: socketLimit, maxFreeSockets: Math.min(8,socketLimit), timeout: 30000};
const agents = {http: new Agent(options), https: new SecureAgent(options)};
let cursor = 0;
const unavailableUntil = upstreams.map(() => 0);
const cooldown = Number(process.env.MEDIA_COOLDOWN_MS || 10000);
const forward = ['range','if-range','if-none-match','if-modified-since','accept-encoding','origin','access-control-request-method','access-control-request-headers'];
const responseHeaders = ['content-type','content-length','content-range','content-encoding','accept-ranges','etag','last-modified','cache-control','vary','access-control-allow-origin','access-control-allow-methods','access-control-allow-headers','access-control-expose-headers','timing-allow-origin','x-content-type-options'];
const server = createServer((req, res) => {
  if (!['GET','HEAD','OPTIONS'].includes(req.method)) {res.writeHead(405,{Allow:'GET, HEAD, OPTIONS'});res.end();return;}
  if (!req.url?.startsWith('/') || req.url.startsWith('//')) {res.writeHead(400);res.end();return;}
  const first = cursor++ % upstreams.length;
  const order = upstreams.map((_, offset) => (first + offset) % upstreams.length);
  const healthy = order.filter(index => unavailableUntil[index] <= Date.now());
  const candidates = healthy.length ? healthy : order;
  let active;
  let incoming;
  res.on('close', () => {if(!res.writableFinished){active?.destroy();incoming?.destroy();}});
  const tryOrigin = (attempt) => {
    if (res.destroyed) return;
    if (attempt >= candidates.length) {res.writeHead(503,{'Retry-After':'2','Content-Type':'text/plain'});res.end('Media origins unavailable');return;}
    const index = candidates[attempt];
    const origin = upstreams[index];
    const headers = Object.fromEntries(forward.filter(key => req.headers[key] !== undefined).map(key => [key,req.headers[key]]));
    let settled = false;
    const retry = (unavailable = true) => { if (settled || res.destroyed) return; settled = true; clearTimeout(timer); if (unavailable) unavailableUntil[index] = Date.now() + cooldown; tryOrigin(attempt + 1); };
    const transport = origin.protocol === 'https:' ? secureRequest : request;
    const call = transport(origin,{path:req.url,method:req.method,headers,agent:origin.protocol === 'https:' ? agents.https : agents.http},up => {
      clearTimeout(timer);
      if (settled || res.destroyed) {up.destroy();return;}
      if ((up.statusCode ?? 502) >= 500 || (up.statusCode === 404 && attempt + 1 < candidates.length)) {up.destroy();retry(up.statusCode !== 404);return;}
      unavailableUntil[index] = 0;
      settled = true; incoming = up;
      const out = Object.fromEntries(responseHeaders.filter(key => up.headers[key] !== undefined).map(key => [key,up.headers[key]]));
      res.writeHead(up.statusCode ?? 502,{...out,'X-Media-Origin':String(index+1)});
      up.on('error',()=>res.destroy());up.pipe(res);
    });
    active = call;
    const timer = setTimeout(()=>{call.destroy();retry();},Number(process.env.MEDIA_CONNECT_TIMEOUT_MS || 1500));
    call.on('error', () => retry());
    call.end();
  };
  tryOrigin(0);
});
server.on('close',()=>{agents.http.destroy();agents.https.destroy();});
server.listen(Number(process.env.MEDIA_GATEWAY_PORT || 8080),process.env.MEDIA_HOST || '127.0.0.1',()=>console.log(server.address()));
