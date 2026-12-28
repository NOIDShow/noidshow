import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {parseFeed,FEED_URL} from '../lib/feed.js';
const cache=new URL('../data/feed-cache.json',import.meta.url);

export function reconcile(previous,xml,now=new Date().toISOString()) {
  if(!/<\/rss>\s*$/i.test(xml)) throw Error('Incomplete RSS');
  const {show,episodes}=parseFeed(xml);
  const old=new Map(previous.episodes.map(e=>[e.number,e]));
  const seen=new Set(), ids=new Set();
  for(const e of episodes){
    if(!Number.isSafeInteger(e.number)||e.number<1||!e.id||!e.name||!/^https:\/\//.test(e.audio)||!e.notesHtml||seen.has(e.number)||ids.has(e.id))
      throw Error('Invalid or duplicate episode '+e.number);
    seen.add(e.number); ids.add(e.id);
    const {modified,...prior}=old.get(e.number)||{};
    e.modified=prior.id ? (JSON.stringify(prior)===JSON.stringify(e) ? modified||e.date : now) : e.date;
  }
  if(!episodes.length||[...old.keys()].some(n=>!seen.has(n))) throw Error('Feed missing existing episodes');
  return {show,episodes};
}

export async function sync({strict=false,request=fetch}={}){
  const previous=JSON.parse(await readFile(cache,'utf8'));
  if(process.env.OFFLINE==='1') return previous;
  for(let i=0;i<3;i++){
    try{
      const res=await request(FEED_URL,{signal:AbortSignal.timeout(15000)});
      if(!res.ok) throw Error('RSS HTTP '+res.status);
      const next=reconcile(previous,await res.text());
      if(JSON.stringify(next)!==JSON.stringify(previous)) await writeFile(cache,JSON.stringify(next,null,2)+'\n');
      return next;
    }catch(err){
      console.warn(err.message);
      if(i===2){if(strict) throw err; return previous}
      await new Promise(resolve=>setTimeout(resolve,1000*2**i));
    }
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) await sync({strict:true});
