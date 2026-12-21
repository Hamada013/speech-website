/* Saves an M-CHAT or BLAF record under its case on the clinic board (forms/dashboard), like the other forms.
   - The board opens the form with ?case=<child id>; without it the child's name finds the case.
   - Forms never add cases: no matching case (or no connection) keeps the record on this device under
     «غير مرتبطة» on the board, to attach there later.
   - Saved sections are in Arabic: the board reads «النتائج» («N من M») for its graphs and «الأهداف المقترحة» for the plan.
   forms/speech-cloud.js is loaded only when saving, so the offline app works without it. */
import {ageMonths,mchatSummary,blafSummary} from './model.mjs';

export const caseId=new URLSearchParams(location.search).get('case')||'';
const UNLINKED='speech-forms-unlinked';
let loading=null;
function cloud(){
 if(window.SpeechCloud)return Promise.resolve(window.SpeechCloud);
 return loading||=new Promise((ok,no)=>{const s=document.createElement('script');s.src=new URL('../../speech-cloud.js',import.meta.url).href;s.onload=()=>window.SpeechCloud?ok(window.SpeechCloud):no(Object.assign(Error('offline'),{code:'unavailable'}));s.onerror=()=>{loading=null;no(Object.assign(Error('offline'),{code:'unavailable'}));};document.head.append(s);});
}

const BAND={low:'منخفضة: متابعة النمو',followup:'متوسطة: مقابلة المتابعة',high:'مرتفعة: إحالة لتقييم متخصص'};
const I=(label,value)=>({label,value:String(value)});

/** The record as the board stores it. */
export function details(config,session){
 const m=session.meta,age=ageMonths(m.dob,m.date),ar=v=>typeof v==='object'?v.ar:v,notes=[...(m.notes?[I('ملاحظات عامة',m.notes)]:[]),...config.items.filter(i=>session.observations[i.id]).map(i=>I(ar(i.label||i.title),session.observations[i.id]))];
 const info=[I('العمر عند الملاحظة',age===null?'—':`${age} شهراً`)];
 let sections;
 if(config.kind==='mchat'){
  const s=mchatSummary(session);
  info.unshift(I('النسخة','M-CHAT الأصلية، 23 بنداً'));
  info.push(I('مصدر الإجابات',m.respondent==='parent'?'أحد الوالدين':m.respondent==='other'?'شخص آخر':'غير محدد'),I('مصدر البنود',m.official?'النموذج الأصلي الرسمي':'الصياغة المحلية المكيّفة'));
  sections=[{title:'معلومات التقييم',items:info},
   {title:'النتائج',items:[I('M-CHAT: استجابات تستدعي الاستيضاح',`${s.score} من 23 · ${s.band?BAND[s.band]:s.complete?'دون فئة: السجل وصفي فقط':'السجل غير مكتمل'}`),I('البنود المجابة',`${s.answered} بنداً من 23`)]},
   {title:'الإجابات',items:config.items.map(i=>{const a=session.answers[i.id],c=a==='yes'||a==='no'?(['11','18','20','22'].includes(i.id)?a==='yes':a==='no'):null;return I(`${i.id}. ${i.question.ar}`,a==null?'—':`${a==='yes'?'نعم':'لا'}${c?' · تستدعي الاستيضاح':''}`);})}];
 }else{
  const s=blafSummary(session,config.items),byId=Object.fromEntries(s.values.map(v=>[v.id,v.score])),total=s.values.reduce((n,v)=>n+v.score,0);
  // The next description of the two lowest-rated domains: the form's own next step, offered as goals for the plan.
  const next=[...s.values].filter(v=>v.score<5).sort((a,b)=>a.score-b.score).slice(0,2).map(v=>{const item=config.items.find(i=>i.id===v.id),o=item.options.find(o=>o.score===v.score+1);return o?I(ar(item.title),o.text.ar):null;}).filter(Boolean);
  sections=[{title:'معلومات التقييم',items:info},
   {title:'النتائج',items:[...(s.complete?[I('BLAF: المجموع',`${total} من 60`)]:[]),I('المجالات المقيّمة',`${s.answered} مجالاً من ${config.items.length}`)]},
   {title:'المجالات',items:config.items.map(i=>I(ar(i.title),byId[i.id]?`${byId[i.id]} من 5 · ${ar(i.options.find(o=>o.score===byId[i.id]).text)}`:'—'))},
   ...(next.length?[{title:'الأهداف المقترحة',items:next}]:[])];
 }
 if(notes.length)sections.push({title:'ملاحظات',items:notes});
 return {form:config.kind==='mchat'?'m-chat':'blaf',title:config.kind==='mchat'?'M-CHAT':'ملاحظة مهارات التواصل BLAF',date:m.date,examiner:m.clinician||'',child:{name:m.child,birth:m.dob||undefined},sections};
}

/** Saves; returns the message to show. Keeps the cloud id on the session so saving again updates it. */
export async function saveToCase(config,session,ar){
 const T=(a,e)=>ar?a:e,d=details(config,session);
 if(!String(d.child.name||'').trim())return {ok:false,text:T('اكتب اسم الطفل في معلومات السجل أولاً.','Type the child’s name in the record details first.')};
 if(caseId&&(!session.cloudCase||session.cloudCase===caseId))d.child.id=caseId;
 const who=d.child.id||d.child.name.trim();
 try{
  const C=await cloud();
  if(!(await C.user()))await C.signIn();
  const r=await C.saveAssessment({...d,assessmentId:session.cloudFor===who?session.cloudId:undefined});
  Object.assign(session,{cloudId:r.assessmentId,cloudFor:who,cloudCase:r.child.id});
  return {ok:true,text:T('حُفظ في ملف الحالة. الحفظ مرة أخرى يحدّث السجل نفسه.','Saved to the case file. Saving again updates the same record.')};
 }catch(error){
  let kept=false;
  try{const list=JSON.parse(localStorage.getItem(UNLINKED)||'[]').filter(x=>x.id!==session.id);list.push({id:session.id,kept:new Date().toISOString(),details:{...d,child:{name:d.child.name,birth:d.child.birth}}});localStorage.setItem(UNLINKED,JSON.stringify(list));kept=true;}catch{}
  const why=error?.code==='no-child'?T('لا توجد حالة بهذا الاسم في لوحة العيادة.','No case with this name on the clinic board.'):error?.code==='unavailable'?T('لا اتصال بلوحة العيادة.','No connection to the clinic board.'):(window.SpeechCloud?.explain?.(error)||T('تعذّر الحفظ.','Could not save.'));
  return {ok:false,text:`${why} ${kept?T('حُفظ على هذا الجهاز في «غير مرتبطة» بلوحة العيادة.','Kept on this device under «غير مرتبطة» on the clinic board.'):''}`.trim()};
 }
}

/** Opened from the board: the case's name and birth date, when this device is already signed in. */
export async function caseChild(){
 if(!caseId)return null;
 try{const C=await cloud();if(!(await C.user()))return null;return (await C.children()).find(c=>c.id===caseId)||null;}catch{return null;}
}
