// Tactile pictures with the real models: a few invented sentences, one at a
// time, and what the board becomes. Costs model quota: run by hand, never in CI.
//
//   node tests/art/live.mjs [origin] [service]      (the service must allow the origin)
import { TACT as T, core } from '../../tools/make.mjs';
const origin = process.argv[2] || 'https://tactbraille.com', service = process.argv[3] || T.cloudEndpoint;
const A=T.art, P=Object.keys(core.SHAPE_PATHS), wait=ms=>new Promise(r=>setTimeout(r,ms)); await A.load(P);
const call=async b=>{ const t=Date.now(); const r=await fetch(service+'/understand',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({pictures:P,...b})}); const d=await r.json(); if(!r.ok) console.log('   HTTP',r.status,JSON.stringify(d).slice(0,200)); await wait(3500); return [d.answer,d.provider,Date.now()-t-3500]; };
const SETS=[
  ['it','un quadro con una volpe su una barca',['la barca deve stare a mare e il tutto sotto un cielo con luna e stelle','la volpe più piccola','togli una stella e metti un faro a destra']],
  ['it','fammi un quadro con una barca sul mare di notte con la luna',['la luna molto più grande, e spostala a sinistra','aggiungi due stelle | e togli le onde','torna a quella di prima']],
  ['it','vorrei disegnare una giraffa sotto un albero',[]],
  ['it','ehm disegnami tipo un castello | con il drago e un cavaliere',['il cavaliere mettilo dall altra parte','il drago un pochino più grande | e aggiungi una nuvola piccola in alto a sinistra','chiamalo il drago buono']],
  ['en','a drawing of a castle with a dragon and the sun',['make the dragon a bit smaller','put a cat where the sun is']]];
for(const [lang,first,edits] of SETS){ const [raw,p,ms]=await call({text:first,lang,art:true}), a=raw&&T.mind.toRequest(raw,T.request.read(first,lang)); console.log(`\n■ ${first}  [${p} ${ms}ms] kind=${a?.kind} title=${a?.topic} lacking=${a?.lacking}`); console.log('   ',JSON.stringify(raw?.things)+' kept '+(a?.things||[]).length); if(a?.kind!=='art') continue;
 let r=A.create({things:a.things,title:a.topic,language:lang}), s=r.scene; console.log('   →',r.said);
 for(const e of edits){ const board=s.things.map(t=>({picture:t.picture,place:A.placeOf(t),size:t.size<34?'small':t.size<58?'medium':'large',row:t.row})).map(t=>t.picture==='boat_open'?{...t,picture:'boat_small'}:t); const [c,q,m]=await call({text:e,lang,board}); console.log(`  · ${e}  [${q} ${m}ms] ${JSON.stringify(c)}`); if(!c) continue;
  const steps=T.mind.toSteps(c,s,e).steps; console.log('     ',JSON.stringify(steps)); if(steps[0]?.do==='undo'){console.log('   → undo');continue;} const z=A.change(s,steps); console.log('   →',z.said); s=z.scene; } }
