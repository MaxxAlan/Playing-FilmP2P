import { createHash } from 'node:crypto';
export function createSegmentCache(budget, maxEntry=1024*1024, maxCaptures=8) {
  const entries=new Map(); let bytes=0, captures=0;
  return {
    eligible(req){return budget>0&&req.method==='GET'&&/^\/releases\/[A-Za-z0-9][A-Za-z0-9_-]{0,63}\/movies\/[a-f0-9]{24}\/(?:film|ep-[1-9]\d*)\/hls\/\d+\/seg-\d+\.ts$/.test(req.url)&&!['range','if-range','if-none-match','if-modified-since','if-match','if-unmodified-since','authorization','cookie','cache-control','pragma'].some(k=>req.headers[k]!==undefined);},
    get(key){const hit=entries.get(key);if(hit){entries.delete(key);entries.set(key,hit);}return hit;},
    capture(key,headers){
      const size=Number(headers['content-length']), tag=headers.etag;
      if(!budget||captures>=maxCaptures||!Number.isSafeInteger(size)||size<=0||size>Math.min(budget,maxEntry)||!/^"sha256-[a-f0-9]{64}"$/.test(tag??'')||headers['content-type']!=='video/mp2t'||!/(?:^|,\s*)immutable(?:,|$)/i.test(headers['cache-control']??'')||headers['content-encoding']||headers.vary||headers['set-cookie']||/\b(?:private|no-store|no-cache)\b/i.test(headers['cache-control']??''))return null;
      captures++;let data=Buffer.allocUnsafe(size), offset=0, finished=false;
      function close(){if(!finished){finished=true;captures--;data=null;}}
      return {
        write(chunk){if(finished)return;if(offset+chunk.length>size){close();return;}chunk.copy(data,offset);offset+=chunk.length;},
        end(){if(finished)return;try{if(offset!==size||'"sha256-'+createHash('sha256').update(data).digest('hex')+'"'!==tag)return;const old=entries.get(key);if(old){bytes-=old.data.length;entries.delete(key);}while(entries.size&&(bytes+size>budget||entries.size>=4096)){const k=entries.keys().next().value;bytes-=entries.get(k).data.length;entries.delete(k);}entries.set(key,{data,headers:{...headers}});bytes+=size;}finally{close();}},
        abort:close
      };
    }
  };
}
