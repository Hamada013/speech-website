/* The clinic board. A case here is linked to one case there (cloudId). Every visit is saved in that case a few seconds
   after the last change and when its report opens: form "aphasia-language" in Arabic, "aphasia-language-en" in English,
   because scores in two languages never share one line. The board's "new assessment" opens ?case=<id>&lang=<ar|en>.
   Cases are only added on the board. A save that fails waits on this device under "not linked" on the board. */
(()=>{'use strict';
const KEY='speech-forms-unlinked',$id=id=>document.getElementById(id),cloud=()=>window.SpeechCloud,app=()=>window.AphasiaApp.clinic,M=AphasiaModel;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const local={get:()=>{try{return JSON.parse(localStorage.getItem(KEY))||[];}catch{return [];}},set:v=>{try{localStorage.setItem(KEY,JSON.stringify(v));}catch{/* full or private */}}};
const GOALS={1:'يذكر اليوم والشهر والمكان بمساعدة تقويم أو ورقة تذكير.',2:'ينفّذ أمراً من خطوة واحدة ثم من خطوتين.',3:'يجيب عن أسئلة نعم/لا بعد سماع قصة قصيرة.',4:'يقترح حلاً لمشكلة يومية بسيطة.',5:'يسمّي أشياء وأفعالاً يومية في الصور.',6:'يكرر كلمات ثم جملاً قصيرة.',7:'يصحّح جملة غير منطقية ويشرح السبب.',8:'يرتّب بالكلام خطوات عمل يومي.',9:'يقرأ كلمات وجملاً قصيرة ويفهمها، ويكتب اسمه والتاريخ.',10:'يحل مسألة شراء بسيطة.',12:'يتذكر معلومات قصيرة ويعيدها بعد دقائق.',13:'يصف صورة بجمل مفهومة، ويستخدم الإشارة عند الحاجة.'};
const FORM={ar:['aphasia-language','التقييم المعرفي واللغوي'],en:['aphasia-language-en','التقييم المعرفي واللغوي بالإنجليزية']};
const langOf=visit=>visit.state.fields.testLanguage==='en'?'en':'ar',docId=v=>`${FORM[langOf(v)][0]}-${v.id}`;
function sections(visit){
 const s=visit.state,line=x=>`${Math.round(x.percent*100)}% · ${x.correct} من ${x.assessed}`,all=M.summarize(items,s);if(!all.assessed&&!Object.keys(s.responses).length)return [];
 const results=[],domains=[],goals=[];
 if(all.assessed)results.push({label:'المجموع',value:line(all)});
 for(const a of reportAreas){const x=M.summarize(items.filter(i=>a.sections.includes(i.section)),s);if(x.assessed)results.push({label:a.ar,value:line(x)});}
 for(let n=1;n<=13;n++){const x=M.summarize(items,s,n);if(!x.assessed)continue;domains.push({label:sectionTitles[n],value:line(x)+(x.unanswered?` · بقي ${x.unanswered}`:'')});if(x.percent<.8&&GOALS[n])goals.push([x.percent,GOALS[n]]);}
 const seen=items.filter(i=>i.observation&&s.responses[i.id]==='present').map(i=>({label:sectionTitles[i.section],value:i.label}));
 const f=s.fields,animals=String(f.fluencyAnimals||'').trim();if(animals)domains.push({label:'الطلاقة اللفظية',value:`${animals} حيواناً في دقيقة`});
 const profile=M.suggest(f),summary=[['انطباع الفاحص',f.clinicalImpression],['التوصيات',f.recommendations],['نمط وصفي محتمل، ليس تشخيصاً',f.profileReviewed&&profile.candidates.map(c=>c.ar).join(' / ')]].filter(r=>r[1]&&String(r[1]).trim()).map(([label,value])=>({label,value:String(value)}));
 return [{title:'النتائج',items:results},{title:'حسب المجال',items:domains},{title:'ملاحظات موجودة',items:seen},{title:'الخلاصة',items:summary},
  {title:'الأهداف المقترحة',items:goals.sort((a,b)=>a[0]-b[0]).slice(0,6).map(([,value],i)=>({label:String(i+1),value}))},
  {title:'معلومات الاختبار',items:[{label:'لغة الاختبار',value:langOf(visit)==='en'?'الإنجليزية':'العربية'},{label:'المهام المُقيّمة',value:`${all.assessed} من ${all.total}`},{label:'ملاحظة',value:'نسب وصفية وليست درجات معيارية.'}]}].filter(x=>x.items.length);
}
const details=(c,v)=>({form:FORM[langOf(v)][0],title:FORM[langOf(v)][1],date:app().dated(v),examiner:String(v.state.fields.examinerName||''),child:{id:c.cloudId,name:c.name},sections:sections(v),assessmentId:docId(v)});
const sent=new Map();let timer=0,queue=Promise.resolve();
function say(text){const n=$id('clinicStatus');if(!n)return;n.textContent=text;n.hidden=!text;clearTimeout(say.t);if(text&&!text.endsWith('…'))say.t=setTimeout(()=>{n.hidden=true;},5000);}
async function saveNow(list,quiet){
 const c=app().active();if(!c||!cloud()||!c.cloudId)return;list=(list||c.assessments).filter(v=>sections(v).length);
 if(!list.length){if(!quiet)say('لا شيء للحفظ بعد: سجّل إجابات أولاً.');return;}
 const packs=list.map(v=>[v,details(c,v)]).filter(([v,d])=>!quiet||sent.get(v.id)!==JSON.stringify(d));if(!packs.length)return;
 try{
  if(!(await cloud().user())){if(quiet)throw Error('signed out');await cloud().signIn();}
  if(!quiet)say('جارٍ الحفظ في ملف الحالة…');
  for(const [v,d]of packs){await cloud().saveAssessment(d);sent.set(v.id,JSON.stringify(d));}
  local.set(local.get().filter(x=>!packs.some(([v])=>x.id===docId(v))));if(!quiet)say('حُفظ في ملف الحالة.');
 }catch(error){
  const kept=local.get().filter(x=>!packs.some(([v])=>x.id===docId(v)));for(const [v,d]of packs)kept.push({id:docId(v),kept:new Date().toISOString(),details:{...d,child:{name:c.name},assessmentId:undefined}});local.set(kept);
  say('حُفظ على هذا الجهاز في «غير مرتبطة» بلوحة العيادة.');
 }
}
const save=(list,quiet)=>queue=queue.then(()=>saveNow(list,quiet));
function changed(visit,now){const c=app().active();if(!c?.cloudId||!visit)return;clearTimeout(timer);const id=visit.id;timer=setTimeout(()=>{const v=app().active()?.assessments.find(a=>a.id===id);if(v)save([v],true);},now?0:5000);}
// ---- choosing the case ----
let list=[];
function signInRow(note,text,then){note.textContent=text+' ';const b=document.createElement('button');b.type='button';b.className='text-button';b.textContent='تسجيل الدخول';b.onclick=()=>cloud().signIn().then(then).catch(()=>{});note.append(b);}
async function pick(){
 app().dialog('clinicDialog');const note=$id('clinicNote');$id('clinicCases').innerHTML='';$id('clinicSearch').value='';note.textContent='جارٍ التحميل…';
 try{if(!cloud())throw Error('لم يتم تحميل الاتصال بالعيادة.');if(!(await cloud().user()))return signInRow(note,'سجّل الدخول بحساب العيادة أولاً.',pick);list=await cloud().children();draw();}
 catch(error){note.textContent=cloud()?.explain?.(error)||String(error.message||error);}
}
function draw(){
 const text=$id('clinicSearch').value,q=cloud().normalizeName(text),digits=text.replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/\D/g,''),c=app().active();
 const rows=list.filter(x=>!text.trim()||(q&&cloud().normalizeName(x.name).includes(q))||(digits&&String(x.code||'').includes(digits))).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));
 $id('clinicNote').textContent=rows.length?'':'لا توجد حالة بهذا الاسم. تُضاف الحالات من لوحة العيادة.';
 $id('clinicCases').innerHTML=rows.map(x=>`<button type="button" class="clinic-case" data-id="${esc(x.id)}" aria-pressed="${c?.cloudId===x.id}"><b dir="auto" data-own-language>${esc(x.name)}</b><bdi dir="ltr">${esc(cloud().formatCode?.(x.code)||x.code||'')}</bdi></button>`).join('');
}
$id('clinicSearch').addEventListener('input',()=>{if(list.length)draw();});
$id('clinicCases').addEventListener('click',async e=>{const b=e.target.closest('[data-id]');if(!b)return;const k=list.find(x=>x.id===b.dataset.id);if(!k||!app().link(app().active()?.id,k))return;$id('clinicDialog').close();refresh();await save();});
function refresh(){const c=app().active();for(const b of document.querySelectorAll('[data-action=clinic]')){const label=c?.cloudId?'محفوظ في ملف الحالة: اضغط للحفظ الآن':'غير مرتبط بحالة: اضغط للربط';b.hidden=!c;b.classList.toggle('linked',!!c?.cloudId);if(b.dataset.ar!==label){b.dataset.ar=label;b.title=label;b.setAttribute('aria-label',label);}}}
// ---- from the board ----
function fromBoard(){
 const params=new URLSearchParams(location.search),id=params.get('case'),lang=params.get('lang')==='en'?'en':'ar';if(!id||!cloud())return;
 const done=()=>{params.delete('case');params.delete('lang');history.replaceState(history.state,'',location.pathname+(params.toString()?'?'+params:'')+location.hash);};
 if(app().openLinked(id,null,lang)){done();refresh();return;}
 say('جارٍ فتح الحالة…');let once=false;
 cloud().onUser(async user=>{
  if(once)return;if(!user){const n=$id('clinicStatus');n.hidden=false;signInRow(n,'سجّل الدخول بحساب العيادة لفتح هذه الحالة.',()=>{});return;}
  once=true;try{const k=(await cloud().children()).find(x=>x.id===id);done();if(!k)return say('هذه الحالة غير موجودة في العيادة.');say('');app().openLinked(id,k,lang);refresh();}catch(error){say(cloud().explain?.(error)||String(error.message||error));}
 });
}
window.AphasiaClinic={changed,refresh,pick,save,sections,details,press:()=>app().active()?.cloudId?save():pick()};
refresh();fromBoard();
})();
