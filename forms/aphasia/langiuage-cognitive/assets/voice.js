/* The recorded questions. One speaker button on each task plays its question, command or sentence, so every person hears
   the same words at the same speed. Arabic questions speak to a man or to a woman: the choice is kept with the case. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.AphasiaVoice=api;api.start();}})(globalThis,function(){'use strict';
const CLIPS={both:'1-1 1-14 1-2 1-3 1-4 1-6 1-7 12sub1-1 12sub1-2 12sub1-3 12sub1-4 12sub1-5 12sub1-6 12sub1-7 12sub1-8 12sub2-1 12sub2-2 12sub4-3 12sub4-3b 2subC-3 2subC-4 2subC-5 2subE-1 2subE-2 2subE-3 3subA-1 3subA-2 3subA-3 3subA-4 3subA-5 3subA-6 3subB-1 3subB-2 3subB-3 3subB-4 3subB 3subC-1 3subC-2 3subC-3 3subC-4 3subC 6subA-1 6subA-2 6subA-3 6subA-4 6subB-1 6subB-2 6subB-3 6subB-4 6subC-1 6subC-2 6subD-1 6subD-2 6subE-1 6subE-2 6subF-1 6subF-2 6subF-3 6subF-4 6subG-1 6subG-2 7subA-1 7subA-2 7subA-3 7subA-4 7subA-5 7subA-6 7subB-1 7subB-2 7subB-3 7subB-4 7subB-5 7subB-6 7subC-1 7subC-2 7subC-3 7subC-4 7subC-5 7subC-6 8-1 8-2 9subD-1 9subH-1 9subH-2 9subH-3 X-does X-odd X-scene X-thing',two:'1-10 1-11 1-13 1-5 1-8 1-9 10-1 10-2 10-3 10-4 10-5 10-6 12sub3-1 12sub3-2 12sub3-3 12sub3-4 12sub3-5 12sub3-6 12sub3-7 12sub3-8 12sub4-1 12sub4-2 12sub4-4 12sub4-5 12sub4-6 12sub4-7 12sub4-8 12sub4-9 13sub4-1 13sub4-2 13sub4-3 2subA-1 2subA-2 2subA-3 2subA-4 2subB-1 2subB-2 2subC-1 2subD-1 2subD-2 2subD-3 2subD-4 2subD-5 2subD-6 2subD-7 2subD-8 3subA-7 3subA-8 4-1 4-2 4-3 4-4 4-5 4-6 8-3 8-4 8-5 8-6 9subD-2 9subE-1 9subF-1 9subF-2 X-aloud X-fix X-fluency X-nonword X-obey X-read X-repeat X-retell X-story X-write',en:'1-1 1-10 1-11 1-13 1-14 1-2 1-3 1-4 1-5 1-6 1-7 1-8 1-9 10-1 10-2 10-3 10-4 10-5 10-6 12sub1-1 12sub1-2 12sub1-3 12sub1-4 12sub1-5 12sub1-6 12sub1-7 12sub1-8 12sub2-1 12sub2-2 12sub3-1 12sub3-2 12sub3-3 12sub3-4 12sub3-5 12sub3-6 12sub3-7 12sub3-8 12sub4-1 12sub4-2 12sub4-3 12sub4-3b 12sub4-4 12sub4-5 12sub4-6 12sub4-7 12sub4-8 12sub4-9 13sub4-1 13sub4-2 13sub4-3 2subA-1 2subA-2 2subA-3 2subA-4 2subB-1 2subB-2 2subC-1 2subC-3 2subC-4 2subC-5 2subD-1 2subD-2 2subD-3 2subD-4 2subD-5 2subD-6 2subD-7 2subD-8 2subE-1 2subE-2 2subE-3 3subA-1 3subA-2 3subA-3 3subA-4 3subA-5 3subA-6 3subA-7 3subA-8 3subB-1 3subB-2 3subB-3 3subB-4 3subB 3subC-1 3subC-2 3subC-3 3subC-4 3subC 4-1 4-2 4-3 4-4 4-5 4-6 6subA-1 6subA-2 6subA-3 6subA-4 6subB-1 6subB-2 6subB-3 6subB-4 6subC-1 6subC-2 6subD-1 6subD-2 6subE-1 6subE-2 6subF-1 6subF-2 6subF-3 6subF-4 6subG-1 6subG-2 7subA-1 7subA-2 7subA-3 7subA-4 7subA-5 7subA-6 7subB-1 7subB-2 7subB-3 7subB-4 7subB-5 7subB-6 7subC-1 7subC-2 7subC-3 7subC-4 7subC-5 7subC-6 8-1 8-2 8-3 8-4 8-5 8-6 9subD-1 9subD-2 9subE-1 9subF-1 9subF-2 9subH-1 9subH-2 9subH-3 X-aloud X-does X-fix X-fluency X-nonword X-obey X-odd X-read X-repeat X-retell X-scene X-story X-thing X-write'};
const SETS=Object.fromEntries(Object.entries(CLIPS).map(([k,v])=>[k,new Set(v.split(' '))]));
// Said before the first task of a group, then only the task itself.
const FIRST={'6subA':'X-repeat','6subB':'X-repeat','6subC':'X-repeat','6subD':'X-repeat','6subE':'X-repeat','6subF':'X-repeat','6subG':'X-nonword','7subA':'X-fix','9subH':'X-write','12sub1':'X-repeat'};
// The task is read or seen, so only the instruction is spoken.
const ONLY={'9subA':'X-odd','9subB':'X-obey','9subC':'X-read','9subG':'X-aloud','13sub2':'X-scene'};
function name(key,lang,gender){if(lang==='en')return SETS.en?.has(key)?'en/'+key:null;if(SETS.both?.has(key))return 'ar/'+key;return SETS.two?.has(key)?`ar/${key}-${gender==='female'?'f':'m'}`:null;}
// Every clip of one task, in the order they are heard.
function forItem(id,group,lang,gender){
 const key=id.replace(/^item-/,''),n=Number(key.split('-').at(-1));let keys;
 if(group==='5')keys=[n<13?'X-thing':'X-does'];
 else if(ONLY[group])keys=[ONLY[group]];
 // A man is asked his wife's name, a woman her husband's. The Arabic and English lists number the two the other way round.
 else if(key==='12sub4-3')keys=[(lang==='en')===(gender==='female')?key:key+'b'];
 else if(group==='12sub2')keys=['X-retell',key];
 else keys=[n===1&&FIRST[group],key].filter(Boolean);
 const list=keys.map(k=>name(k,lang,gender));return list.at(-1)?list.filter(Boolean):[];
}
const forStory=(group,lang,gender)=>['X-story',group].map(k=>name(k,lang,gender)).filter(Boolean);
const forFluency=(lang,gender)=>[name('X-fluency',lang,gender)].filter(Boolean);
const needsGender=(id,lang)=>{const key=id.replace(/^item-/,'');return key==='12sub4-3'||lang!=='en';};
function start(){
 const icons=AphasiaIcons,$id=id=>document.getElementById(id),app=()=>window.AphasiaApp.clinic,store=new Map(),player=new Audio();let run=0,lit=null;
 const url=n=>`audio/${n}.m4a`,lang=()=>AphasiaLanguage.get(),gender=()=>app().active()?.gender||app().active()?.research?.sex;
 // Fetched ahead, so a press speaks at once and also works offline (a phone's player cannot read the saved copy by itself).
 function ready(n){if(!store.has(n))store.set(n,fetch(url(n)).then(r=>{if(!r.ok)throw Error(n);return r.blob();}).then(b=>URL.createObjectURL(b)).then(u=>{store.get(n).src=u;return u;}).catch(()=>{store.delete(n);return url(n);}));return store.get(n);}
 function light(b){if(lit)lit.setAttribute('aria-pressed','false');lit=b;b?.setAttribute('aria-pressed','true');}
 function stop(){run++;player.pause();light(null);}
 function once(src){return new Promise((ok,no)=>{player.onended=ok;player.onerror=()=>no(Error('sound'));player.src=src;player.play().catch(no);});}
 async function play(names,button){
  if(lit===button){stop();return;}stop();const me=run;light(button);
  try{for(const [i,n]of names.entries()){if(i)await new Promise(r=>setTimeout(r,450));if(me!==run)return;const p=ready(n),src=p.src||await p;if(me!==run)return;await once(src);if(me!==run)return;}}
  catch{if(me===run){$id('voiceStatus').textContent='تعذر تشغيل الصوت.';$id('voiceStatus').hidden=false;setTimeout(()=>{$id('voiceStatus').hidden=true;},4000);}}
  if(me===run)light(null);
 }
 function speaker(label,icon,names,id){const b=document.createElement('button');b.type='button';b.className='voice-button';b.innerHTML=icons.svg(icon);b.title=label;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed','false');b.names=names;
  b.onclick=()=>{if(!gender()&&app().active()&&needsGender(id,lang()))return ask(()=>play(names(),b));play(names(),b);};return b;}
 let after=null;function ask(then){after=then;app().dialog('voiceDialog');}
 function setGender(g){app().setGender(g);refresh();}
 function refresh(){const g=gender(),has=!!app().active();document.querySelectorAll('[data-gender]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gender===g)));$id('homeVoice').hidden=!has;ahead();}
 function ahead(){for(const b of document.querySelectorAll('#assessmentStage .voice-button'))if(b.offsetParent)b.names().forEach(ready);}
 for(const i of items){
  const row=document.createElement('div');row.className='voice-row';const names=()=>forItem(i.id,i.group,lang(),gender());
  if(document.querySelector(`[data-task-group="${i.group}"]`))row.append(speaker('سماع القصة','story',()=>forStory(i.group,lang(),gender()),i.id));
  if(names().length)row.append(speaker('سماع السؤال','speaker',names,i.id));
  if(row.children.length)i.card.querySelector('.task-content .button-row, .task-content [data-result]').closest('.button-row,.task-content>*').before(row);
 }
 const fluency=$id('fluencyAnimals')?.closest('.card');if(fluency){const row=document.createElement('div');row.className='voice-row';row.append(speaker('سماع السؤال','speaker',()=>forFluency(lang(),gender()),'X-fluency'));fluency.prepend(row);}
 document.querySelectorAll('[data-gender]').forEach(b=>b.addEventListener('click',()=>{setGender(b.dataset.gender);if(b.closest('#voiceDialog')){$id('voiceDialog').close();const then=after;after=null;then?.();}}));
 Object.assign(api,{stop,refresh,moved(){stop();ahead();}});refresh();
}
const api={forItem,forStory,forFluency,start,SETS};return api;
});
