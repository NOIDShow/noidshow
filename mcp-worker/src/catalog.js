export const collectionId="no-id";
export function catalogItem(e){
 return {id:e.id,item_id:e.id,kind:"episode",type:"episode",collection:collectionId,title:e.title,
  date:e.published,published:e.published,url:e.url,summary:e.notes.replace(/\s+/g," ").slice(0,400),
  audio:e.audio,transcripts:e.transcripts};
}
function cursorOffset(cursor){
 if(!cursor)return 0;
 try{const v=JSON.parse(atob(cursor));if(Number.isSafeInteger(v.offset)&&v.offset>=0)return v.offset}catch{}
 throw Error("Invalid cursor");
}
const cursorFor=offset=>btoa(JSON.stringify({offset}));
export function browseCatalog(all,{kinds,types,collection,since,cursor,limit=30}={}){
 if(!Number.isInteger(limit)||limit<1||limit>100)throw Error("Limit must be 1–100");
 if(since&&!Number.isFinite(Date.parse(since)))throw Error("Invalid since date");
 const permits=a=>!a?.length||a.some(x=>["episode","episodes","podcast","podcasts"].includes(x.toLowerCase()));
 const rows=permits(kinds)&&permits(types)&&(!collection||collection===collectionId)?all.filter(e=>!since||Date.parse(e.published)>=Date.parse(since)):[];
 const offset=cursorOffset(cursor),items=rows.slice(offset,offset+limit).map(catalogItem);
 return {items,next_cursor:offset+items.length<rows.length?cursorFor(offset+items.length):null};
}
export function collectionInfo(all){return {collections:[{id:collectionId,collection:collectionId,title:"NO ID",kind:"podcast",url:"https://noidshow.com/",count:all.length}]}}
export function paginateWords(text,cursor){
 const words=text.trim().split(/\s+/).filter(Boolean),offset=cursorOffset(cursor);
 return {text:words.slice(offset,offset+4000).join(" "),next_cursor:offset+4000<words.length?cursorFor(offset+4000):null};
}
