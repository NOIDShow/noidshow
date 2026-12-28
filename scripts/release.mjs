// Record significant page changes, including related links and caption corrections.
// Exclude time-dependent asset query strings and layout changes outside the article.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const read=p=>readFile(p,'utf8');
const cache='data/feed-cache.json', state='data/episode-release.json';
const previous=JSON.parse(await read(state).catch(err=>{if(err.code==='ENOENT')return '{}';throw err}));
const data=JSON.parse(await read(cache));
const hashes={};
const now=new Date().toISOString();
for(const ep of data.episodes){
  const page=await read('dist/episodes/'+ep.number+'/index.html');
  const article=page.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
  const schema=JSON.parse(page.match(/application\/ld\+json">(.+?)<\/script>/)[1]);
  delete schema.dateModified;
  const hash=sha(JSON.stringify([article,schema,page.match(/<title>(.*?)<\/title>/)[1]]));
  if(previous.hashes?.[ep.number] && previous.hashes[ep.number]!==hash)ep.modified=now;
  hashes[ep.number]=hash;
}
const revision=sha(JSON.stringify(hashes));
const next={revision,hashes};
await writeFile(cache,JSON.stringify(data,null,2)+'\n');
await writeFile(state,JSON.stringify(next,null,2)+'\n');
