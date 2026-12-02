const $ = id => document.getElementById(id);
const pdf = 'https://nlpdl.nlp.gov.ph/PE02/ct004/PE02T0000012/PE02T0000012p0012.pdf';
const wordPattern = /\p{L}+(?:[-’']\p{L}+)*/gu;
const node = (tag, value, cls) => {
  const el = document.createElement(tag);
  if (value != null) el.textContent = value;
  if (cls) el.className = cls;
  return el;
};
function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem('adarna.' + key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem('adarna.' + key, JSON.stringify(value)); } catch { /* Private browsing may disable storage. */ }
}
let lang = stored('language','fr') === 'en' ? 1 : 0;
const t = (fr,en) => lang ? en : fr;
const chapters = [
  [1,'Couverture','Cover'],[2,'Présentation','Introduction'],[4,'Évaluation initiale','Initial assessment'],
  [10,'Personnages, lieux et dialogues','Characters, settings and dialogue'],
  [27,'Idées, opinions et croyances','Ideas, opinions and beliefs'],
  [36,'Points de vue et traditions','Perspectives and traditions'],
  [44,'Évaluation finale','Final assessment'],[49,'Corrigé imprimé','Printed answer key']
];
const state = stored('answers', {});
let data, words, page, tab, activeWord;
const verses = new Map();
const questionPages = [];
function record(id,value) {
  state[id]=value;
  save('answers',state);
  updateScore();
}
function updateScore() {
  const score=$('score');
  if(!score)return;
  const initial=page<10;
  const items=data.exercises.filter(e=>initial?e.p<=9:e.p>=44);
  let graded=0,correct=0;
  for(const e of items){
    const s=state[e.id];
    if(!s?.checked)continue;
    if(e.choices){
      graded++;
      if([].concat(e.key).includes(s.choice))correct++;
    }else if(s.self!=null){
      graded++;
      if(s.self)correct++;
    }
  }
  score.textContent=t('Bilan de l’évaluation','Assessment progress')+' · '+graded+'/'+items.length+' '+t('réponses corrigées','answers marked')+' · '+correct+' '+t('point(s)','point(s)');
  if(initial && graded===items.length)score.textContent+=correct>=38
    ?t(' · Le module propose de passer au module 13.',' · The module suggests continuing to module 13.')
    :t(' · Le module propose de poursuivre les trois leçons.',' · The module suggests working through the three lessons.');
}
function chapter(n) {return chapters.filter(a=>a[0]<=n).at(-1)[1+lang];}
function route() {
  const hash=new URLSearchParams(location.hash.slice(1));
  const n=Number(hash.get('page')||28);
  page=Number.isInteger(n)&&n>=1&&n<=49?n:28;
  tab=['exercises','sources'].includes(hash.get('view'))?hash.get('view'):'read';
}
function go(n, mode, scroll=false) {
  location.hash='page='+n+(mode==='read'?'':'&view='+mode);
  if(scroll) $('navigator').scrollIntoView({block:'start'});
}
const vowels={a:'ᜀ',e:'ᜁ',i:'ᜁ',o:'ᜂ',u:'ᜂ'};
const consonants={k:'ᜃ',g:'ᜄ',ng:'ᜅ',t:'ᜆ',d:'ᜇ',n:'ᜈ',p:'ᜉ',b:'ᜊ',m:'ᜋ',y:'ᜌ',r:'ᜍ',l:'ᜎ',w:'ᜏ',s:'ᜐ',h:'ᜑ'};
const foreign={juan:'huwan',juana:'huwana',juang:'huwang',juanang:'huwanang',maria:'mariya',blanca:'blangka',cristal:'kristal',los:'los',fernando:'pernando',herdan:'herdan'};
function bayWord(raw) {
  let s=raw.toLowerCase();
  s=foreign[s]||s;
  if(s==='ng') s='nang';
  if(s==='mga') s='manga';
  s=s.replaceAll('ñ','ny').replaceAll('’','').replaceAll("'","").replace(/qu(?=[ie])/g,'k').replace(/c(?=[ie])/g,'s').replaceAll('c','k').replaceAll('f','p').replaceAll('v','b').replaceAll('z','s').replaceAll('j','dy').replaceAll('x','ks');
  const tokens=s.match(/ng|./gu)||[];
  let out='';
  for(let i=0;i<tokens.length;i++){
    const x=tokens[i];
    if(!consonants[x]){out+=vowels[x]||x;continue;}
    out+=consonants[x];
    const next=tokens[i+1];
    if(!vowels[next]){out+='᜔';continue;}
    out+=next==='a'?'':'ei'.includes(next)?'ᜒ':'ᜓ';
    i++;
  }
  return out;
}
const bay = s=>s.replace(wordPattern,bayWord);
function wordKey(s){return s.toLowerCase().replaceAll("'","’");}
function gloss(raw,b) {
  const w=wordKey(raw);
  if(b.v===576 && w==='buwan')return t('lune','moon');
  if(b.v===576 && w==='tala')return t('étoile du matin','morning star');
  if(b.v===576 && w==='aba')return t('ô !','O!');
  return (words[w]||words[raw.toLowerCase()])?.tr[lang]||raw;
}
function hideTip(){ $('tooltip').hidden=true; }
function showTip(button,text){
  const tip=$('tooltip');tip.textContent=text;tip.hidden=false;
  const r=button.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
  tip.style.left=Math.max(5,Math.min(innerWidth-w-5,r.left+(r.width-w)/2))+'px';
  tip.style.top=(r.top>h+8?r.top-h-5:r.bottom+5)+'px';
}
function linked(text,b){
  const span=node('span');let last=0;
  for(const match of text.matchAll(wordPattern)){
    span.append(text.slice(last,match.index));
    const raw=match[0],btn=node('button',raw,'word');
    btn.type='button';btn.lang='tl';
    const help=()=>showTip(btn,gloss(raw,b));
    btn.onpointerenter=e=>{if(e.pointerType!=='touch')help();};
    btn.onpointerleave=btn.onblur=hideTip;btn.onfocus=help;
    btn.onclick=()=>showWord(btn,raw,b);
    span.append(btn);last=match.index+raw.length;
  }
  span.append(text.slice(last));return span;
}
const posNames={noun:['nom','noun'],verb:['verbe','verb'],adj:['adjectif','adjective'],adv:['adverbe','adverb'],pron:['pronom','pronoun'],prep:['préposition','preposition'],conj:['conjonction','conjunction'],particle:['particule','particle'],intj:['interjection','interjection'],name:['nom propre','proper name'],num:['numéral','numeral'],det:['déterminant','determiner'],phrase:['locution','phrase'],affix:['affixe','affix'],suffix:['suffixe','suffix'],prefix:['préfixe','prefix'],contraction:['contraction','contraction']};
function section(parent,title){
  const s=node('section',null,'definition');s.append(node('h3',title));parent.append(s);return s;
}
function showWord(btn,raw,b){
  hideTip();activeWord=btn;
  const key=wordKey(raw),entry=words[key]||words[raw.toLowerCase()];
  $('ref').textContent='P. '+page+(b.v?' · '+t('Strophe ','Stanza ')+b.v:'');
  $('wordTitle').textContent=raw;
  const body=$('wordBody');body.replaceChildren();
  body.append(node('p',gloss(raw,b)),node('p',bay(raw),'bay'));
  const excerpt=section(body,b.v?t('La strophe','The stanza'):t('Le passage','The passage'));
  const original=node('p',stripVerse(b),'quote');original.lang='tl';excerpt.append(original,node('p',b.tr[lang]));
  const role=data.roles[b.v+'-'+key];
  if(role)section(body,t('Fonction dans ce vers','Role in this verse')).append(node('p',role[lang]));
  if(entry?.entries?.length){
    const dict=section(body,t('Dans le dictionnaire','Dictionary entries'));
    for(const e of entry.entries){
      dict.append(node('strong',(posNames[e.pos]?.[lang]||e.pos)+(e.ipa?' · '+e.ipa:'')));
      const senses=node('ul');
      e.s.forEach((s,i)=>senses.append(node('li',lang?s:(e.sf[i]||s))));
      dict.append(senses);
      if(e.e)dict.append(node('p',t('Étymologie · ','Etymology · ')+(lang?e.e:e.ef||e.e),'hint'));
    }
  }
  const link=node('a',t('Consulter le Wiktionnaire ↗','Consult Wiktionary ↗'));
  link.href='https://'+t('fr','en')+'.wiktionary.org/wiki/'+encodeURIComponent(key)+'#'+t('Tagalog','Tagalog');link.target='_blank';link.rel='noopener';body.append(link);
  if(!$('card').open)$('card').showModal();
  $('card').scrollTop=0;$('close').focus();
}
function stripVerse(b){return b.v?b.t.replace(/^(?:(?:\d+[.)]|[a-e]\.)\s+)?\d{3}\s+/,''):b.t;}
function verseBlock(b,interactive){
  const wrap=node('div',null,interactive?'poem':'extract');
  wrap.append(node('span',t('Strophe ','Stanza ')+(b.v||b.cont)+(b.cont?t(' · suite',' · continued'):''),'eyeline'));
  const lines=node('div',null,'verse-lines');lines.lang='tl';
  const body=stripVerse(b);
  body.split('\n').forEach((line,i)=>{
    const row=node(b.under?.includes(i+1)?'u':'span');
    row.append(interactive?linked(line,b):line);
    if(i)lines.append('\n');
    lines.append(row);
  });wrap.append(lines);
  if($('script').checked)wrap.append(node('span',bay(body),'bay linebreak'));
  if($('parallel').checked)wrap.append(node('span',b.tr[lang].replaceAll(' / ','\n'),'translation linebreak'));
  return wrap;
}
function renderReading(parent){
  parent.append(node('h2',chapter(page),'sect'),node('p',t('Survole un mot pour le traduire. Sélectionne-le pour lire le passage et consulter le dictionnaire.','Hover over a word for a gloss. Select it to read the passage and consult the dictionary.'),'hint'));
  if(page===49)parent.append(node('p',t('A11 est imprimé « T ». Le récit donne « M » : Don Juan tue les deux gardiens (p. 11). En G3a, le vers précise « plus de trois ans ».','A11 is printed as “T”. The story gives “M”: Don Juan kills both guardians (p. 11). For G3a the verse specifies “more than three years”.'),'apparatus'));
  let last=-1,para;
  for(const b of data.pages[page-1]){
    if(b.v||b.cont){parent.append(verseBlock(b,true));last=-1;continue;}
    if(b.g!==last){para=node('p',null,'prose'+($('parallel').checked||$('script').checked?' parallel':''));parent.append(para);last=b.g;}
    const seg=node('span',null,'segment');const txt=linked(b.t,b);txt.lang='tl';if(page===49)txt.className='linebreak';
    seg.append(txt);
    if($('script').checked)seg.append(node('span',bay(b.t),'bay'));
    if($('parallel').checked)seg.append(node('span',b.tr[lang],'translation'));
    para.append(seg,' ');
  }
}
function action(txt,fn){const b=node('button',txt);b.onclick=fn;return b;}
function exercise(e){
  const el=node('section',null,'exercise'),saved=state[e.id]||{};
  el.append(node('h3',e.label+(e.v?' · '+t('strophe ','stanza ')+e.v:'')));
  if(e.v)el.append(verseBlock({...verses.get(e.v),under:e.under},true));
  const prompt=node('p',e.q,'prompt');prompt.lang='tl';el.append(prompt);
  if($('parallel').checked)el.append(node('p',e.tr[lang],'translation'));
  const feedback=node('div',null,'feedback');feedback.setAttribute('aria-live','polite');feedback.hidden=true;
  const show=()=>{
    const s=state[e.id]||{},choice=s.choice;
    feedback.hidden=false;feedback.replaceChildren();feedback.classList.remove('good');
    if(e.choices){
      if(choice==null){feedback.append(t('Choisis une réponse.','Choose an answer.'));return;}
      const keys=Array.isArray(e.key)?e.key:[e.key],right=keys.includes(choice);
      feedback.classList.toggle('good',right);
      feedback.append(node('strong',right?t('Bonne réponse.','Correct.'):t('À revoir.','Try again.')));
      keys.forEach(k=>feedback.append(node('p',e.choices[k]+' · '+e.ct[k][lang])));
    }else{
      feedback.append(node('strong',t('Réponse proposée','Model answer')),node('p',e.answer),node('p',e.at[lang]));
      if(page<=9||page>=44){
        const group=node('div',null,'selfmark');
        for(const [ok,label] of [[true,t('Ma réponse convient','My answer matches')],[false,t('À retravailler','Needs work')]]){
          const btn=action(label,()=>{record(e.id,{...state[e.id],self:ok,checked:true});show();});
          btn.setAttribute('aria-pressed',String(s.self===ok));group.append(btn);
        }
        feedback.append(group);
      }
    }
    if(e.why)feedback.append(node('p',e.why[lang]));
    if(e.note)feedback.append(node('p',lang?e.en:e.note));
  };
  if(e.choices){
    const opts=node('div',null,'options');opts.setAttribute('role','radiogroup');opts.setAttribute('aria-label',e.q);
    e.choices.forEach((c,i)=>{
      const label=node('label'),input=node('input');input.type='radio';input.name=e.id;input.value=i;input.checked=saved.choice===i;
      input.onchange=()=>{record(e.id,{choice:i,checked:false});feedback.hidden=true;};
      label.append(input,node('span',c+($('parallel').checked?' · '+e.ct[i][lang]:'')));opts.append(label);
    });el.append(opts);
  }else{
    const area=node('textarea');area.setAttribute('aria-label',e.q);area.placeholder=t('Ta réponse…','Your answer…');area.value=saved.text||'';
    area.oninput=()=>{record(e.id,{text:area.value,checked:false});feedback.hidden=true;};el.append(area);
  }
  const grade=action(e.choices?t('Vérifier','Check'):t('Comparer au corrigé','Compare with model answer'),()=>{
    if(!e.choices||state[e.id]?.choice!=null)record(e.id,{...state[e.id],checked:true});show();
  });grade.className='grade';el.append(grade,feedback);if(saved.checked)show();return el;
}
function renderExercises(parent){
  const items=data.exercises.filter(e=>e.p===page);
  parent.append(node('h2',chapter(page),'sect'),node('p',t('Les réponses sont enregistrées dans ce navigateur. Pour une question ouverte, compare ta formulation avec le corrigé.','Answers are saved in this browser. For open questions, compare your wording with the model answer.'),'hint'));
  if(!items.length){
    parent.append(node('p',t('Aucun exercice sur cette page.','There are no exercises on this page.')));
    const near=questionPages.find(n=>n>page)||questionPages.at(-1);parent.append(action(t('Exercices · p. ','Exercises · p. ')+near,()=>go(near,'exercises')));return;
  }
  if(page<=9||page>=44){
    const score=node('p',null,'apparatus');score.id='score';score.setAttribute('aria-live','polite');parent.append(score);updateScore();
  }
  items.forEach(e=>parent.append(exercise(e)));
}
function source(parent,title,body,links){
  const el=node('section',null,'info');el.append(node('h3',title),node('p',body));
  for(const [label,href] of links){const a=node('a',label);a.href=href;el.append(a,' ');}
  parent.append(el);
}
function renderInfo(parent){
  source(parent,t('Le texte','The text'),t('Transcription des 49 pages du Modyul 12 de Filipino 1, programme EASE du Department of Education des Philippines. Ce module présente des strophes choisies du poème Ibong Adarna. Les numéros suivent le PDF.','Transcription of all 49 pages of Filipino 1, EASE Module 12, from the Philippine Department of Education. The module presents selected stanzas of Ibong Adarna. Page numbers follow the PDF.'),[[t('Fac-similé de la Bibliothèque nationale','National Library facsimile'),pdf]]);
  source(parent,t('Traduction et dictionnaire','Translation and dictionary'),t('Les traductions des strophes, de la page 28 et des modèles de réponse ont été rédigées pour cette édition. Les autres traductions du commentaire et de nombreuses gloses sont automatiques et peuvent être approximatives. Les notices lexicales donnent les sens du dictionnaire. Les notes de fonction grammaticale se rapportent aux vers indiqués.','The stanzas, page 28 and model answers were translated for this edition. Other commentary translations and many word glosses are automatic and may be approximate. Dictionary entries list lexical senses. Grammatical notes refer to the specified verses.'),[['Wiktionary','https://en.wiktionary.org/'],['Kaikki','https://kaikki.org/dictionary/Tagalog/'],['CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/']]);
  source(parent,t('Écriture et prononciation','Script and pronunciation'),t('Le texte source est déjà en alphabet latin. La translittération en baybayin est une aide moderne, générée par règles. Le signe ᜔ annule la voyelle inhérente. E et I partagent un signe, de même que O et U. Les noms étrangers sont approximatifs. Les transcriptions entre barres obliques dans le dictionnaire donnent la prononciation en alphabet phonétique international.','The source already uses the Latin alphabet. Rule-based Baybayin is a modern reading aid. The mark ᜔ cancels the inherent vowel. E and I share a sign, as do O and U. Foreign names are approximations. Dictionary transcriptions between slashes give pronunciations in the International Phonetic Alphabet.'),[['Unicode · Tagalog','https://www.unicode.org/charts/PDF/U1700.pdf']]);
  source(parent,t('Exercices et corrigés','Exercises and answer keys'),t('Les deux évaluations se passent séparément. Les exercices des trois leçons reprennent les corrigés du module ou proposent une réponse argumentée. Les écarts avec le corrigé imprimé sont signalés à la correction. Deux questions de lecture de la page 28 accompagnent la strophe de l’étoile du matin.','The two assessments are independent. Exercises in all three lessons use the printed keys or a model response. Discrepancies with the printed key are noted in the feedback. Two reading questions on page 28 accompany the morning-star stanza.'),[[t('Corrigé imprimé, p. 49','Printed key, p. 49'),pdf+'#page=49']]);
}
function choices(){return tab==='exercises'?questionPages:Array.from({length:49},(_,i)=>i+1);}
function neighbor(step){
 const ns=choices();
 return step<0?ns.filter(n=>n<page).at(-1):ns.find(n=>n>page);
}
function render(){
  hideTip();route();
  $('language').value=t('fr','en');document.documentElement.lang=t('fr','en');
  const labels={langLabel:t('Traduction','Translation'),subtitle:t('De nouvelles aventures','New adventures'),readTab:t('Lecture','Read'),workTab:t('Exercices','Exercises'),infoTab:t('Sources et conventions','Sources and notes'),pgLabel:'Page',facsimile:t('Fac-similé ↗','Facsimile ↗'),parallelLabel:t('Afficher la traduction','Show translation'),scriptLabel:t('Afficher le baybayin','Show Baybayin')};
  for(const [id,l] of Object.entries(labels))$(id).textContent=l;
  $('prev').ariaLabel=t('Page précédente','Previous page');$('next').ariaLabel=t('Page suivante','Next page');$('close').ariaLabel=t('Fermer','Close');
  for(const [id,mode] of [['readTab','read'],['workTab','exercises'],['infoTab','sources']])$(id).setAttribute('aria-current',String(tab===mode));
  $('readerControls').hidden=$('navigator').hidden=tab==='sources';
  const select=$('page');select.replaceChildren();
  for(const n of [...new Set([...choices(),page])].sort((a,b)=>a-b)){
    const opt=node('option',String(n)+' · '+chapter(n));opt.value=n;opt.selected=n===page;select.append(opt);
  }
  $('prev').disabled=!neighbor(-1);$('next').disabled=!neighbor(1);$('facsimile').href=pdf+'#page='+page;
  const parent=$('content');parent.replaceChildren();parent.setAttribute('aria-busy','false');
  if(tab==='sources'){renderInfo(parent);return;}
  if(tab==='read')renderReading(parent);else renderExercises(parent);
  const nav=node('div',null,'actions');
  for(const step of [-1,1]){
    const n=neighbor(step);if(n)nav.append(action((step<0?'← ':'')+t('Page ','Page ')+n+(step>0?' →':''),()=>go(n,tab,true)));
  }
  parent.append(nav);
}
async function start(){
  [data,words]=await Promise.all(['module','words'].map(async name=>{
    const r=await fetch('data/'+name+'.json');if(!r.ok)throw Error(r.status);return r.json();
  }));
  for(const p of data.pages)for(const b of p)if(b.v&&(!verses.has(b.v)||stripVerse(b).length>stripVerse(verses.get(b.v)).length))verses.set(b.v,b);
  questionPages.push(...[...new Set(data.exercises.map(e=>e.p))].sort((a,b)=>a-b));
  $('parallel').checked=stored('parallel',false);$('script').checked=stored('script',false);
  for(const id of ['parallel','script'])$(id).onchange=()=>{save(id,$(id).checked);render();};
  $('language').onchange=e=>{lang=Number(e.target.value==='en');save('language',e.target.value);render();};
  $('page').onchange=e=>go(Number(e.target.value),tab);
  $('readTab').onclick=()=>go(page,'read');$('infoTab').onclick=()=>go(page,'sources');
  $('workTab').onclick=()=>go(questionPages.includes(page)?page:questionPages.find(n=>n>page)||questionPages.at(-1),'exercises');
  $('prev').onclick=()=>go(neighbor(-1),tab);$('next').onclick=()=>go(neighbor(1),tab);
  $('close').onclick=()=>$('card').close();
  $('card').onclick=e=>{const r=$('card').getBoundingClientRect();if(e.target===$('card')&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))$('card').close();};
  $('card').onclose=()=>{activeWord?.focus({preventScroll:true});hideTip();};
  addEventListener('hashchange',render);addEventListener('scroll',hideTip,{passive:true});render();
}
start().catch(()=>{$('content').setAttribute('aria-busy','false');$('content').textContent=t('Le module n’a pas pu être chargé. Recharge la page.','The module could not be loaded. Reload the page.');});
