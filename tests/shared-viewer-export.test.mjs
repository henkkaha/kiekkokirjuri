import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { SHARED_MESSAGES, sharedText } from '../shared-messages.js';

const source=readFileSync(new URL('../shared-viewer.js',import.meta.url),'utf8');
// Run the actual asynchronous UI handlers without booting the unrelated viewer.
const handlers=source.slice(source.indexOf('function filename('),source.indexOf("document.addEventListener('click'"));
function deferred() {
  let resolve,reject;
  const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
}
function button(text) {
  const label={textContent:text};
  const attributes=new Map();
  return {
    isConnected:true, disabled:false, label, attributes,
    querySelector(selector) {assert.equal(selector,'span');return label;},
    setAttribute(name,value) {attributes.set(name,value);},
    removeAttribute(name) {attributes.delete(name);},
    set innerHTML(markup) {label.textContent=markup.match(/<span>(.*?)<\/span>/)[1];},
  };
}
function harness(selectedLanguage='fi') {
  const clipboard=deferred(),poster=deferred();
  const notices=[],previews=[],writes=[],posterRequests=[];
  const noticeElement={hidden:false};
  const context={
    game:{home:'EKS White',away:'Vastustaja'},language:selectedLanguage,
    imageBusy:false,exportToken:0,readToken:0,
    location:{href:'https://example.test/kooste.html#v1.j.snapshot'},
    navigator:{clipboard:{writeText(value){writes.push(value);return clipboard.promise;}}},
    createPoster(game,language){posterRequests.push({game,language});return poster.promise;},
    openImagePreview(blob,options){previews.push({blob,options});},
    notice(message){notices.push(message);},
    $:id=>{assert.equal(id,'viewer-notice');return noticeElement;},
    icon:name=>`<svg data-icon="${name}"></svg>`,
    sharedText,
    tr:(key,values={})=>sharedText(key,values,context.language),
  };
  const api=vm.runInNewContext(`${handlers}\n({copyViewerLink,openViewerImage})`,context);
  return {api,context,clipboard,poster,notices,previews,writes,posterRequests,noticeElement};
}

test('viewer link copy has immediate pending feedback and confirms only a completed clipboard write',async()=>{
  const f=harness(),control=button('Kopioi linkki');
  const done=f.api.copyViewerLink(control);
  assert.equal(control.label.textContent,'Kopioidaan…');
  assert.equal(control.disabled,true);
  assert.equal(control.attributes.get('aria-busy'),'true');
  assert.equal(f.noticeElement.hidden,true);
  assert.deepEqual(f.writes,[f.context.location.href]);
  assert.deepEqual(f.notices,[]);
  await f.api.copyViewerLink(control);
  assert.equal(f.writes.length,1,'repeated taps do not start concurrent clipboard writes');
  f.clipboard.resolve();await done;
  assert.equal(control.label.textContent,'Kopioitu');
  assert.equal(control.disabled,false);
  assert.equal(control.attributes.has('aria-busy'),false);
  assert.deepEqual(f.notices,['Linkki kopioitu leikepöydälle.']);
});

test('viewer clipboard failure restores its button and gives no false success',async()=>{
  const f=harness('en'),control=button('Copy link');
  const done=f.api.copyViewerLink(control);
  f.clipboard.reject(new Error('Permission denied'));await done;
  assert.equal(control.label.textContent,'Copy link');
  assert.equal(control.disabled,false);
  assert.equal(f.notices.length,1);
  assert.match(f.notices[0],/^Could not copy/);
});

test('pending viewer clipboard results cannot change a different language, match or replaced control',async()=>{
  for (const change of [f=>{f.context.language='sv';},f=>{f.context.game={home:'New',away:'Match'};},f=>{f.context.readToken++;},(_f,control)=>{control.isConnected=false;}]) {
    for (const failure of [false,true]) {
      const f=harness(),control=button('Kopioi linkki');
      const done=f.api.copyViewerLink(control);
      change(f,control);
      if(failure)f.clipboard.reject(new Error('Late failure'));else f.clipboard.resolve();
      await done;
      assert.deepEqual(f.notices,[]);
      assert.equal(control.label.textContent,'Kopioidaan…','the old control is not rewritten using a new context');
    }
  }
});

test('viewer opens a prepared image preview in the selected language without automatic download or native sharing',async()=>{
  const f=harness('sv'),control=button('Öppna matchbild');
  const original=structuredClone(f.context.game);
  const done=f.api.openViewerImage(control);
  assert.equal(control.label.textContent,'Skapar bilden…');
  assert.equal(control.disabled,true);
  assert.equal(f.context.imageBusy,true);
  assert.deepEqual(f.posterRequests,[{game:f.context.game,language:'sv'}]);
  assert.deepEqual(f.previews,[]);
  await f.api.openViewerImage(control);
  assert.equal(f.posterRequests.length,1);
  const blob={type:'image/png'};f.poster.resolve(blob);await done;
  assert.equal(f.previews.length,1);
  assert.equal(f.previews[0].blob,blob);
  assert.deepEqual(JSON.parse(JSON.stringify(f.previews[0].options)),{
    filename:'eks-white-vastustaja-sv.png',alt:'Matchreferat: EKS White mot Motståndare',language:'sv',
  });
  assert.equal(control.label.textContent,'Öppna matchbild');
  assert.equal(control.disabled,false);
  assert.equal(control.attributes.has('aria-busy'),false);
  assert.equal(f.context.imageBusy,false);
  assert.deepEqual(f.context.game,original);
});

test('stale image generation cannot open a preview after language, match or control changes',async()=>{
  for (const change of [f=>{f.context.language='en';f.context.exportToken++;f.context.imageBusy=false;},f=>{f.context.game={home:'New',away:'Match'};f.context.exportToken++;f.context.imageBusy=false;},(_f,control)=>{control.isConnected=false;}]) {
    const f=harness(),control=button('Avaa ottelukuva');
    const done=f.api.openViewerImage(control);
    change(f,control);
    f.poster.resolve({type:'image/png'});await done;
    assert.deepEqual(f.previews,[]);
    assert.deepEqual(f.notices,[]);
  }
});

test('failed image generation restores controls and allows another attempt',async()=>{
  const f=harness(),control=button('Avaa ottelukuva');
  const done=f.api.openViewerImage(control);
  f.poster.reject(new Error('Canvas failed'));await done;
  assert.equal(control.disabled,false);
  assert.equal(control.label.textContent,'Avaa ottelukuva');
  assert.equal(f.context.imageBusy,false);
  assert.deepEqual(f.previews,[]);
  assert.deepEqual(f.notices,['Kuvan luominen ei onnistunut. Yritä uudelleen.']);
});

test('viewer export labels and image descriptions cover all three supported languages',()=>{
  const placeholders=text=>[...text.matchAll(/\{([^}]+)\}/g)].map(match=>match[1]).sort();
  for(const [key,translations] of Object.entries(SHARED_MESSAGES)) {
    for(const language of ['en','sv']) {
      assert.ok(translations[language]?.trim(),`${language}: ${key}`);
      assert.deepEqual(placeholders(translations[language]),placeholders(key));
    }
  }
  for(const language of ['fi','en','sv']) {
    for(const key of ['Avaa ottelukuva','Kopioidaan…','Kopioitu','Linkki kopioitu leikepöydälle.']) {
      assert.ok(sharedText(key,{},language).length>0);
      if(language!=='fi')assert.notEqual(sharedText(key,{},language),key);
    }
  }
});
