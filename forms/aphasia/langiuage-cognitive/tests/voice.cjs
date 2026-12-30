// The speaker buttons: every task plays the right recordings, for a man, a woman and in English; the choice is asked once.
const {chromium,webkit}=require(process.env.SITE_PLAYWRIGHT||'playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..'),app='/forms/aphasia/langiuage-cognitive/',here=path.resolve(__dirname,'..'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.m4a':'audio/mp4'};
const server=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'text/plain'});r.end(d||'');});});
const cloud=`window.SpeechCloud={user:async()=>({uid:'x'}),onUser:f=>setTimeout(()=>f({uid:'x'})),normalizeName:s=>s,children:async()=>[{id:'k1',name:'مثال',code:'1'},{id:'k2',name:'مثال ثان',code:'2',gender:'female'}],saveAssessment:async()=>{}};`;
(async()=>{await new Promise(r=>server.listen(0,r));const url=`http://127.0.0.1:${server.address().port}${app}`,browser=await (process.env.APP_ENGINE==='webkit'?webkit:chromium).launch(),shots=process.env.SHOTS;
const ctx=await browser.newContext({viewport:{width:Number(process.env.W||1000),height:Number(process.env.H||760)},serviceWorkers:'block'});await ctx.route('**/speech-cloud.js',r=>r.fulfill({contentType:'text/javascript',body:cloud}));
// A player that notes what it is given and ends after 60 ms: the test browsers have no sound card.
await ctx.addInitScript(()=>{window.heard=[];window.names={};const f=window.fetch;window.fetch=async(u,o)=>{const r=await f(u,o);if(/m4a/.test(u)){const b=await r.blob();b.voice=u;return {ok:r.ok,blob:async()=>b};}return r;};const c=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{const u=c(b);window.names[u]=b.voice;return u;};window.Audio=class{pause(){clearTimeout(this.t);}async play(){window.heard.push((window.names[this.src]||this.src).replace(/.*audio\/|\.m4a/g,''));this.t=setTimeout(()=>this.onended(),60);}};});
const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));const shot=n=>shots&&page.screenshot({path:`${shots}/v-${n}.png`});
await page.goto(url+'?case=k1');await page.waitForFunction(()=>window.AphasiaApp?.debug().db.cases[0]?.cloudId==='k1');
// Every clip on disk is used and every name asked for exists.
const used=await page.evaluate(()=>{const S=new Set(),none=[];for(const lang of ['ar','en'])for(const g of ['male','female']){for(const i of items){const n=AphasiaVoice.forItem(i.id,i.group,lang,g);n.forEach(x=>S.add(x));if(!n.length&&!i.observation&&g==='male')none.push(lang+' '+i.id);}for(const s of ['3subB','3subC'])AphasiaVoice.forStory(s,lang,g).forEach(x=>S.add(x));AphasiaVoice.forFluency(lang,g).forEach(x=>S.add(x));}return {used:[...S],none};});
const disk=['ar','en'].flatMap(l=>fs.readdirSync(here+'/audio/'+l).map(f=>l+'/'+f.slice(0,-4)));
assert.deepEqual(used.used.filter(n=>!disk.includes(n)),[]);assert.deepEqual(disk.filter(n=>!used.used.includes(n)),[]);
assert.deepEqual(used.none,['ar item-1-12','ar item-2subC-2','en item-1-12','en item-2subC-2']);
const go=id=>page.evaluate(id=>{const n=[...document.querySelectorAll('#assessmentStage .card')].filter(c=>c.dataset.itemId).findIndex(c=>c.dataset.itemId===id);window.heard.length=0;let k=0;while(document.querySelector(`[data-item-id="${id}"]`).offsetParent===null&&k++<240)document.querySelector('[data-action=next]').click();return n;},id);
const press=async(sel='[aria-label="سماع السؤال"]')=>page.locator(`#assessmentStage .voice-button${sel}:visible`).first().click(),done=()=>page.waitForFunction(()=>!document.querySelector('.voice-button[aria-pressed=true]')),heard=()=>page.evaluate(()=>heard.splice(0));
await shot('home');await page.click('[data-action=continue]');
await go('item-1-5');await shot('task');await press();await page.waitForSelector('#voiceDialog[open]');await shot('ask');assert.deepEqual(await heard(),[]);
await page.click('#voiceDialog [data-gender=male]');await page.waitForFunction(()=>heard.length===1);await done();assert.deepEqual(await heard(),['ar/1-5-m']);
await go('item-3subB-1');await shot('story');await press('[aria-label="سماع القصة"]');await page.waitForFunction(()=>heard.length===2);await done();assert.deepEqual(await heard(),['ar/X-story-m','ar/3subB']);
await go('item-5-13');await press();await done();assert.deepEqual(await heard(),['ar/X-does']);await shot('verb');
await go('item-6subF-1');await press();await page.waitForFunction(()=>heard.length===2);await done();assert.deepEqual(await heard(),['ar/X-repeat-m','ar/6subF-1']);
// Pressing again stops it; so does the next task.
await press();await press();await page.waitForTimeout(700);assert.equal((await heard()).length,1);await press();await page.click('[data-action=next]');await page.waitForTimeout(700);assert.equal((await heard()).length,1);
assert.equal(await page.locator('.voice-button[aria-pressed=true]').count(),0);
await go('item-12sub4-3');await press();await done();assert.deepEqual(await heard(),['ar/12sub4-3']);
await page.click('.app-bar [data-action=home]');await page.click('#homeVoice [data-gender=female]');assert.equal(await page.evaluate(()=>AphasiaApp.debug().db.cases[0].gender),'female');
assert.deepEqual(await page.evaluate(()=>['ar','en'].map(l=>['male','female'].map(g=>AphasiaVoice.forItem('item-12sub4-3','12sub4',l,g)[0]))),[['ar/12sub4-3','ar/12sub4-3b'],['en/12sub4-3b','en/12sub4-3']]);
await page.click('[data-language=en]');await page.waitForFunction(()=>document.documentElement.dir==='ltr');await shot('home-en');await page.click('[data-action=continue]');await page.evaluate(()=>{while(!document.querySelector('[data-action=previous]').disabled)document.querySelector('[data-action=previous]').click();});
await go('item-1-5');await press('[aria-label="Hear the question"]');await done();assert.deepEqual(await heard(),['en/1-5']);
// A case from the board already says man or woman.
await page.goto(url+'?case=k2');await page.waitForFunction(()=>AphasiaApp.debug().db.cases.length===2);assert.equal(await page.getAttribute('#homeVoice [data-gender=female]','aria-pressed'),'true');
assert.deepEqual(errors,[]);console.log('Aphasia voice: every clip used once named, man, woman and English ('+(process.env.APP_ENGINE||'chromium')+')');await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1);});
