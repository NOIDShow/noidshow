import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('all RSS pages, titles, previews, sitemap and canonical identity',()=>{
  const map=read('dist/sitemap.xml'),titles=new Set(),descriptions=new Set();
  const {episodes}=JSON.parse(read('data/feed-cache.json'));
  assert.equal(map.match(/<loc>https:\/\/noidshow.com\/episodes\/\d+\//g).length,episodes.length);
  for(const ep of episodes){
    const path='/episodes/'+ep.number+'/',url='https://noidshow.com'+path;
    const html=read('dist'+path+'index.html');
    assert.ok(map.includes('<loc>'+url+'</loc><lastmod>'));
    assert.ok(html.includes('rel="canonical" href="'+url+'"'));
    assert.ok(!html.includes('content="noindex"'));
    const schema=JSON.parse(html.match(/application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(schema.url,url);
    assert.equal(schema.image,ep.image);
    assert.equal(schema.associatedMedia.contentUrl,ep.audio);
    assert.equal(schema.name,ep.name);
    assert.ok(html.includes('name="twitter:title"'));
    titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
    descriptions.add(schema.description);
  }
  assert.equal(titles.size,episodes.length);
  assert.equal(descriptions.size,episodes.length);
});
test('chapter targets, dates, time ranges and internal links',()=>{
  const {episodes}=JSON.parse(read('data/feed-cache.json'));
  for(const e of episodes){
    const html=read('dist/episodes/'+e.number+'/index.html');
    const schema=JSON.parse(html.match(/application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(schema.datePublished,e.date);
    assert.equal(schema.associatedMedia.duration,'PT'+e.duration+'S');
    assert.equal(schema.hasPart.length,e.timestamps.length);
    for(const c of schema.hasPart){
      assert.ok(c.startOffset>=0&&c.startOffset<c.endOffset&&c.endOffset<=e.duration);
      assert.ok(html.includes('id="t-'+c.startOffset+'"'));
      assert.ok(html.includes('href="'+new URL(c.url).pathname+'#t-'+c.startOffset+'"'));
    }
    for(const [,n] of html.matchAll(/href="\/episodes\/(\d+)\//g))assert.ok(episodes.some(x=>x.number===+n));
  }
});
