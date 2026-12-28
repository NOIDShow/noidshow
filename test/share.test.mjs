import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {episodeRow} from '../src/assets/js/render.js';
import vm from 'node:vm';
const code=readFileSync('src/assets/js/site.js','utf8').split('/* ---------------- copy & share ---------------- */')[1].split('/* ---------------- newsletter')[0];
const origin='https://noidshow.com';
for(const mode of ['copy','native','fallback']) test('share '+mode,async()=>{
  let click,actual;
  const navigator={};
  if(mode!=='copy') navigator.share=async ({url})=>{if(mode==='fallback')throw Error();actual=url};
  vm.runInNewContext(code,{URL,navigator,location:{origin},document:{addEventListener:(_,fn)=>click=fn},copyText:url=>{actual=url;return true},toast(){}});
  for(const ep of JSON.parse(readFileSync('data/feed-cache.json')).episodes){
    const share=episodeRow(ep).match(/data-share="([^"]+)"/)[1];
    await click({target:{closest:q=>q==='[data-share]'?{dataset:{share}}:null}});
    assert.equal(actual,origin+'/episodes/'+ep.number+'/');
  }
});
