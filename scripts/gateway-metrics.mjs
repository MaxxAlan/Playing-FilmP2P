export function createGatewayMetrics(count, intervalMs, emit = console.log) {
  const fresh = () => ({ attempts:0, headers:0, headerMsSum:0, headerMsMax:0, completed:0, retries:0, bodyTimeouts:0, downstreamBlocked:0, bytes:0, activePeak:0 });
  let origins = Array.from({length:count},fresh), requests=0, busy=0, completed=0;
  const active=Array(count).fill(0);
  const enabled=intervalMs>0;
  let since=Date.now();
  function flush(){
    const now=Date.now();
    emit(JSON.stringify({event:'media.gateway.metrics',intervalMs:now-since,requests,busy,completed,origins:origins.map((s,i)=>({...s,active:active[i],headerMsMean:s.headers?Math.round(s.headerMsSum/s.headers*100)/100:null}))}));
    origins=active.map(n=>({...fresh(),activePeak:n}));requests=busy=completed=0;since=now;
  }
  const timer=enabled?setInterval(flush,intervalMs):null;
  timer?.unref();
  return {
    request(){if(enabled)requests++;}, busy(){if(enabled)busy++;},
    attempt(i,n){if(enabled){active[i]=n;origins[i].attempts++;origins[i].activePeak=Math.max(origins[i].activePeak,n);}},
    release(i,n){if(enabled)active[i]=n;},
    headers(i,ms){if(enabled){const s=origins[i];s.headers++;s.headerMsSum+=ms;s.headerMsMax=Math.max(s.headerMsMax,ms);}},
    retry(i){if(enabled)origins[i].retries++;},
    timeout(i,blocked){if(enabled){origins[i].bodyTimeouts++;if(blocked)origins[i].downstreamBlocked++;}},
    finish(i,bytes){if(enabled){completed++;origins[i].completed++;origins[i].bytes+=bytes;}},
    close(){if(timer)clearInterval(timer);},
  };
}
