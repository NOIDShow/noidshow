import test from 'node:test';
import assert from 'node:assert/strict';
import {parseVtt,transcript} from '../scripts/transcripts.mjs';
import {readFileSync,existsSync} from 'node:fs';
test('WebVTT speaker, cue and markup handling',()=>{
  assert.deepEqual(parseVtt('WEBVTT\n\n1\n00:00:05.123 --> 00:00:06.240\n<v Paul>Hello</v>'),[{t:5.123,end:6.24,text:'Paul: Hello'}]);
  assert.deepEqual(parseVtt('<html>not captions</html>'),[]);
});
test('all available captions are rendered as text with seek controls',async()=>{
  for(const e of JSON.parse(readFileSync('data/feed-cache.json')).episodes){
    if(!existsSync('data/transcripts/'+e.number+'.vtt'))continue;
    const html=readFileSync('dist/episodes/'+e.number+'/index.html','utf8');
    assert.ok(html.includes('id="transcript"')&&html.includes('class="cue"'));
    const result=await transcript(e);
    assert.ok(result.text.length>0&&html.includes(result.html));
  }
});
