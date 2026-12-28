import test from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,readFileSync as read,writeFileSync as write,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
test('staged publication, correction, retry, outage and no-op across two builds',()=>{
  const cwd=mkdtempSync(join(tmpdir(),'noid-'));
  try{
    for(const p of ['src','lib','scripts','package.json','site.config.js','data/feed-cache.json'])cpSync(p,join(cwd,p),{recursive:true});
    const run=(args,env={})=>execFileSync(process.execPath,args,{cwd,env:{...process.env,OFFLINE:'1',...env},stdio:'pipe'});
    const build=()=>run(['scripts/build.mjs']);
    const file=p=>read(join(cwd,p),'utf8');
    const data=JSON.parse(file('data/feed-cache.json'));
    const n=Math.max(...data.episodes.map(e=>e.number))+1;
    // Replay real items in a stand-alone test site with a synthetic future release.
    const item=e=>`<item><guid>${e.id}</guid><title>${e.number} - ${e.name}</title><pubDate>${e.date}</pubDate><enclosure url="${e.audio}"/><description><![CDATA[<p>Fixture notes</p>]]></description></item>`;
    const xml='<rss><channel>'+item({id:'test-id',number:n,name:'Test release',date:'2099-01-01',audio:'https://example.com/test.mp3'})+data.episodes.map(item).join('')+'</channel></rss>';
    const update=xml=>{
      write(join(cwd,'fixture.xml'),xml);
      run(['--input-type=module','-e',`import {sync} from './scripts/feed-sync.mjs';import fs from 'node:fs';
        let calls=0;globalThis.setTimeout=f=>f();
        await sync({request:async()=>{if(!calls++)throw Error('retry');return new Response(fs.readFileSync('fixture.xml'))}});
        if(calls<2)throw Error('no retry');`],{OFFLINE:'0'});
    };
    update(xml);build();
    const page='dist/episodes/'+n+'/index.html';
    for(const p of ['dist/index.html','dist/episodes/index.html',page])assert.ok(file(p).includes('Test release'));
    assert.ok(file('dist/sitemap.xml').includes('/episodes/'+n+'/'));
    update(xml.replace('Test release','Corrected release'));build();
    assert.ok(file(page).includes('Corrected release'));
    run(['scripts/release.mjs']);build();
    const saved=file('data/feed-cache.json'),release=file('data/episode-release.json');
    update(xml.replace('Test release','Corrected release'));run(['scripts/release.mjs']);
    assert.equal(saved,file('data/feed-cache.json'));assert.equal(release,file('data/episode-release.json'));
    update('<rss>');build();
    assert.equal(saved,file('data/feed-cache.json'));assert.ok(file(page).includes('Corrected release'));
  }finally{rmSync(cwd,{recursive:true,force:true})}
});
