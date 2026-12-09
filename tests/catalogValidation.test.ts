import { describe,it,expect } from 'vitest';
import { validateCatalog,posterLocation,mediaUrl } from '../src/features/movies/api/catalogValidation';
describe('catalog validation',()=>{
  it('canonicalizes GitHub blob images without changing the file',()=>{
    expect(posterLocation('https://github.com/crytals-sc/json-link/blob/img/a%20b.jpg?raw=true')).toBe('https://raw.githubusercontent.com/crytals-sc/json-link/refs/heads/img/a%20b.jpg');
    expect(posterLocation('javascript:alert(1)')).toBe('/poster-unavailable.svg');
    expect(mediaUrl('//evil.test/a')).toBeUndefined();
  });
  it('drops malformed records and duplicate ids without losing valid episodes',()=>{
    const result=validateCatalog([null,{id:1,title:'A',poster:'a.jpg',episodes:[null,{name:'Tập 2',driveId:'abc'}]},{id:'1',title:'B'},{id:2,title:'C',poster:'javascript:bad'}]);
    expect(result.rejected).toBe(1);expect(result.duplicates).toBe(1);
    expect(result.movies).toHaveLength(2);
    expect(result.movies[0].episodes).toHaveLength(2);
    expect(result.movies[1].poster).toBe('/poster-unavailable.svg');
  });
});
