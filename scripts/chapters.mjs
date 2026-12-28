import {esc,fmtTime} from '../src/assets/js/render.js';
export function chapters(ep,path){
  const rows=ep.timestamps.map(({t,label})=>{
    const id='t-'+t;
    const url=path+'#'+id;
    return `<li id="${id}"><h3><a class="chapter" data-seek="${t}" href="${url}"><span class="chapter__t">${fmtTime(t)}</span><span class="chapter__l">${esc(label)}</span></a></h3><button type="button" class="link-quiet" data-share="${url}" data-share-title="${esc(label)}" aria-label="Share chapter at ${fmtTime(t)}">Share</button></li>`;
  }).join('');
  return rows?'<section class="chapter-index"><h2>Chapters</h2><ol class="chapters">'+rows+'</ol></section>':'';
}
export function episodeSchema(ep,description,url,site){
  const duration=ep.duration?'PT'+ep.duration+'S':undefined;
  return {
    '@context':'https://schema.org','@type':'PodcastEpisode','@id':url+'#episode',
    name:ep.name,description,url,datePublished:ep.date,dateModified:ep.modified,
    episodeNumber:ep.number,image:ep.image,inLanguage:'en-US',timeRequired:duration,
    partOfSeries:{'@type':'PodcastSeries',name:site.name,url:site.url,webFeed:site.feed},
    associatedMedia:{'@type':'AudioObject',contentUrl:ep.audio,duration,encodingFormat:'audio/mpeg'},
    hasPart:ep.timestamps.map(({t,label},i)=>({
      '@type':'Clip',name:label,url:url+'#t-'+t,startOffset:t,
      endOffset:ep.timestamps[i+1]?.t??(ep.duration||undefined),
      partOfEpisode:{'@id':url+'#episode'}
    }))
  };
}
