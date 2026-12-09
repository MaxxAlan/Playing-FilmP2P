import { describe, expect, it, vi } from 'vitest';
import { firstCatalog } from '../src/features/movies/api/catalogRace';
describe('catalog mirror selection', () => {
  it('does not request backup when primary returns immediately', async () => {
    const load = vi.fn(async () => [1]);
    expect(await firstCatalog(['primary','backup'],load,100)).toEqual({value:[1],index:0});
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('uses backup on primary failure and aborts loser', async () => {
    const signals: AbortSignal[] = [];
    const load = async (url: string, signal: AbortSignal) => {
      signals.push(signal);
      if(url==='primary') throw new Error('unavailable');
      return [2];
    };
    expect(await firstCatalog(['primary','backup'],load,100)).toEqual({value:[2],index:1});
    expect(signals[0].aborted).toBe(true);
  });
  it('uses backup when primary is slow', async () => {
    let cancelled = false;
    const load = (url: string, signal: AbortSignal): Promise<number[]> => url==='backup' ? Promise.resolve([2]) : new Promise((_,reject) => {
      signal.addEventListener('abort',()=>{cancelled=true;reject(new Error('aborted'));},{once:true});
    });
    expect(await firstCatalog(['primary','backup'],load,5)).toEqual({value:[2],index:1});
    expect(cancelled).toBe(true);
  });
  it('allows primary to finish when backup fails', async () => {
    const load = (url: string): Promise<number[]> => url==='backup' ? Promise.reject(new Error('unavailable')) : new Promise(resolve=>setTimeout(()=>resolve([1]),30));
    expect(await firstCatalog(['primary','backup'],load,5)).toEqual({value:[1],index:0});
  });
  it('rejects when all configured sources fail', async () => {
    await expect(firstCatalog(['a','b'],async()=>{throw new Error('unavailable');},5)).rejects.toThrow('unavailable');
  });
});
