import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcile} from '../scripts/feed-sync.mjs';
const item=n=>`<item><title>${n} - Test</title><guid>x${n}</guid><pubDate>2026-12-24</pubDate><enclosure url="https://example.org/a.mp3"/><description>Notes</description></item>`;
const feed=(...ids)=>'<rss><channel>'+ids.map(item).join('')+'</channel></rss>';
test('new, unchanged, corrected, truncated and duplicate feeds',()=>{
  const first=reconcile({episodes:[]},feed(1));
  const both=reconcile(first,feed(2,1));
  assert.equal(both.episodes.length,2);
  assert.deepEqual(reconcile(both,feed(2,1)),both);
  assert.equal(reconcile(both,feed(2,1).replace('Notes','Fix'),'now').episodes[0].modified,'now');
  for(const bad of [feed(2),feed(1,2,2),'<rss>']) assert.throws(()=>reconcile(both,bad));
});
