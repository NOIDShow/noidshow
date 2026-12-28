import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {esc,fmtTime} from '../src/assets/js/render.js';
const file=n=>new URL('../data/transcripts/'+n+'.vtt',import.meta.url);
const clock=s=>s.split(':').reduce((a,x)=>a*60+Number(x),0);
export function parseVtt(source) {
  const cues=[];
  if(!source.trimStart().startsWith('WEBVTT')) return cues;
  for(const block of source.replace(/\r/g,'').split(/\n\s*\n/)){
    const match=block.match(/^([\d:.]+) --> ([\d:.]+).*\n([\s\S]+)/m);
    if(!match)continue;
    const t=clock(match[1]),end=clock(match[2]);
    const text=match[3].replace(/<v(?:\.\S+)? ([^>]+)>/g,'$1: ').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
    if(text&&end>t&&t>=0&&Number.isFinite(end))cues.push({t,end,text});
  }
  return cues;
}
export async function transcript(ep){
  const source=await readFile(file(ep.number),'utf8').catch(err=>{if(err.code==='ENOENT')return '';throw err});
  const cues=parseVtt(source);
  if(!cues.length)return {html:'',text:''};
  const groups=[];
  for(const cue of cues){
    if(!groups.length||cue.t-groups.at(-1).t>=25)groups.push({...cue});
    else groups.at(-1).text+=' '+cue.text;
  }
  const paragraphs=groups.map(g=>`<p><button type="button" class="cue" data-seek="${g.t}" aria-label="Play from ${fmtTime(g.t)}">${fmtTime(g.t)}</button> ${esc(g.text)}</p>`).join('\n');
  return {text:groups.map(g=>g.text).join(' '),html:`
  <details class="transcript" id="transcript">
    <summary>Episode transcript</summary>
    <p>${source.includes('NOTE Local ASR')?'Automatic transcription':'RSS.com transcript'} · May contain errors. Select a time to play from there.</p>
    <label>Search this transcript <input type="search" autocomplete="off" placeholder="Name, topic or phrase"></label>
    <output aria-live="polite"></output>
    <div tabindex="0" class="passages">${paragraphs}</div>
  </details>`};
}
export async function refresh(episodes){
  const pending=episodes.filter(e=>e.transcript);
  async function worker(){
    while(pending.length){
      const ep=pending.shift();
      try{
        if(new URL(ep.transcript).origin!=='https://transcripts.rss.com')continue;
        const res=await fetch(ep.transcript,{signal:AbortSignal.timeout(15000)});
        if(!res.ok)throw Error('HTTP '+res.status);
        const raw=await res.text();
        const old=await readFile(file(ep.number),'utf8').catch(()=>null);
        if(raw===old)continue;
        const cues=parseVtt(raw);
        if(!cues.length||cues.at(-1).end<ep.duration*0.9||cues.at(-1).end>ep.duration+60)throw Error('Check transcript length');
        await writeFile(file(ep.number),raw);
        ep.modified=new Date().toISOString();
      }catch(err){console.warn('::warning::Transcript '+ep.number+' retained for retry: '+err.message)}
    }
  }
  await Promise.all(Array.from({length:4},worker));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const cache=new URL('../data/feed-cache.json',import.meta.url);
  const data=JSON.parse(await readFile(cache,'utf8'));
  await refresh(data.episodes);
  await writeFile(cache,JSON.stringify(data,null,2)+'\n');
}
