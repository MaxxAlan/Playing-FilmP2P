import { describe, expect, it } from 'vitest';
import { resolvePlatform, lowMemoryAndroid, resourceLimits } from '../src/shared/lib/deviceRuntime';
describe('platform runtime', () => {
  it('recognizes iPad desktop UA, iPhone and Android tablet', () => {
    expect(resolvePlatform('production',{width:810,touch:true,userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X)'})).toBe('ipad');
    expect(resolvePlatform('production',{width:390,touch:true,userAgent:'iPhone'})).toBe('ios');
    expect(resolvePlatform('production',{width:800,touch:true,userAgent:'Android'})).toBe('android-tablet');
    expect(resolvePlatform('production',{width:393,touch:true,userAgent:'Android Mobile'})).toBe('android');
    expect(resolvePlatform('ios',{width:1440,touch:false,userAgent:'Windows'})).toBe('ios');
  });
  it('caps resource usage only on constrained Android devices', () => {
    expect(lowMemoryAndroid('android',2)).toBe(true);
    expect(lowMemoryAndroid('android',undefined)).toBe(false);
    expect(lowMemoryAndroid('ios',2)).toBe(false);
    expect(lowMemoryAndroid('android-tablet',4)).toBe(false);
    const profile={pageSize:12,posterWidth:640,videoHeight:720};
    expect(resourceLimits(profile,true)).toEqual({pageSize:6,posterWidth:320,videoHeight:360});
    expect(resourceLimits(profile,false)).toBe(profile);
  });
});
