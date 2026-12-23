'use strict';
const online=location.hostname==='tv-shqippp.github.io';
const apiRoot='https://api.github.com/repos/Tv-shqippp/tv-config-app/';
const site='https://tv-shqippp.github.io/shqipkosovatv-admin/';
let access='',catalog=null,dirtyCatalog=false;
const extraPages=[
 ['tv','Canali TV','Modifica il catalogo pubblico. Le modifiche ai canali hanno un salvataggio separato.'],
 ['play','Automazioni','Controlla le ultime esecuzioni e avvia i flussi GitHub.'],
 ['star','Aggiornamenti','Invia un APK firmato per la verifica e la pubblicazione.'],
 ['film','Backup','Scarica una copia o recupera una versione precedente.']
];
function link(parent,title,url){
 const a=el('a',parent,title,'link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a
}
function login(next){
 if($('login'))return;
 const box=el('dialog',document.body);box.id='login';
 el('h2',box,'ShqipKosovaTV');
 el('p',box,'Accedi con un token GitHub fine-grained limitato al repository Tv-shqippp/tv-config-app. Viene usato solo in questa scheda.');
 el('p',box,'Abilita Contents e Actions in lettura e scrittura. Non concedere accesso ad altri repository.');
 link(box,'Crea token su GitHub ↗','https://github.com/settings/personal-access-tokens/new?name=ShqipKosovaTV&target_name=Tv-shqippp&contents=write&actions=write');
 const f=el('input',box);f.type='password';f.autocomplete='off';f.placeholder='github_pat_…';f.setAttribute('aria-label','Token GitHub');
 const msg=el('p',box,$('error').hidden?'':$('error').textContent);
 const submit=button(box,'Accedi',async()=>{
  if(!/^github_pat_[A-Za-z0-9_]+$/.test(f.value.trim())){msg.textContent='Usa un token fine-grained.';return}
  access=f.value.trim();f.value='';submit.disabled=true;
  try{
   const repo=await gh('');
   if(!repo.permissions?.push)throw Error('Serve accesso in scrittura a tv-config-app.');
   box.close();box.remove();next()
  }catch(e){access='';msg.textContent=e.message;submit.disabled=false}
 });submit.className='primary';
 box.onclose=()=>box.remove();box.showModal()
}
async function gh(path,body,method=body?'POST':'GET'){
 const r=await fetch(path?apiRoot+path:apiRoot.slice(0,-1),{method,headers:{Authorization:'Bearer '+access,'Content-Type':'application/json',Accept:'application/vnd.github+json'},body:body?JSON.stringify(body):undefined,redirect:'error',cache:'no-store',credentials:'omit'});
 if(!r.ok)throw Error(({401:'Token scaduto o non valido.',403:'Permessi GitHub insufficienti o limite API raggiunto.',404:'Repository, file o automazione non disponibile. Controlla i permessi.',409:'Conflitto. Ricarica i dati prima di riprovare.',422:'GitHub ha rifiutato la richiesta. Controlla i campi e la versione online.'})[r.status]||'GitHub HTTP '+r.status);
 return r.status===204?{}:r.json()
}
function encode(data){
 let str='';for(let i=0;i<data.length;i+=16384)str+=String.fromCharCode(...data.subarray(i,i+16384));return btoa(str)
}
const bytes=value=>new TextEncoder().encode(JSON.stringify(value,null,2)+'\n');
async function readFile(file,ref='main'){
 const entry=await gh('contents/'+file+'?ref='+encodeURIComponent(ref));
 const raw=entry.encoding==='base64'?entry:await gh('git/blobs/'+entry.sha);
 const text=new TextDecoder().decode(Uint8Array.from(atob(raw.content),c=>c.charCodeAt(0))).trim();
 return {sha:entry.sha,data:file.endsWith('.json')?JSON.parse(text):text}
}
async function saveFile(file,data,sha,message){
 const r=await gh('contents/'+file,{message,content:encode(bytes(data)),sha,branch:'main'},'PUT');
 return {commit:r.commit.sha,revision:r.content.sha}
}
function valid(value,msg){if(!value)throw Error(msg)}
function checkHome(c){
 const key=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s);
 valid(c.version===1&&bytes(c).length<=32768&&['red','blue','default'].includes(c.theme),'Formato Home non valido');
 const n=c.announcement;
 valid(n.title.length<=100&&n.message.length<=800&&(n.message.trim()?key(n.id):!n.id),'Controlla ID e testo dell’avviso');
 for(const [id,url] of Object.entries(c.domains)){
  if(!url)continue;
  const u=new URL(url);
  valid(url.length<=250&&u.protocol==='https:'&&u.origin+u.pathname===url.replace(/^(https:\/\/[^/]+)$/,'$1/')&&u.port===''&&/^[a-z0-9.-]+\.[a-z]+$/i.test(u.hostname)&&(u.pathname==='/'||id==='filma24'&&/^\/kategori\/[\w-]+\/?$/.test(u.pathname)),'Dominio HTTPS non valido per '+id)
 }
 for(const v of [c.logo,c.background])if(v)valid(v.length<=500&&/^https:\/\/[a-z0-9.-]+(\/[^\s]*)?$/i.test(v),'Immagine HTTPS non valida');
 valid((c.banner||'').length<=120,'Banner troppo lungo');
 for(const [k,v] of Object.entries(c.labels||{}))valid(key(k)&&typeof v==='string'&&v.length<=32,'Nome sezione non valido');
 for(const [k,v] of Object.entries(c.maintenance))valid(key(k)&&v.trim()&&v.length<=400,'Controlla il messaggio di manutenzione');
 valid([c.hiddenSections,c.featuredSeries,c.order||[]].every(list=>Array.isArray(list)&&list.every(key))&&!c.hiddenSections.some(id=>['tv','sport','film-e-serie'].includes(id)),'Controlla le sezioni')
}
async function cloudRequest(path,data){
 if(path==='load'){
  const [r,u,f,s]=await Promise.all(['remote.json','update.json','source.txt','sc_domain.txt'].map(name=>readFile(name)));
  return {config:r.data,revision:r.sha,release:u.data.versionName,notes:u.data.releaseNotes,filma24:f.data,streamingCommunity:s.data}
 }
 checkHome(data.config);
 return saveFile('remote.json',data.config,data.revision,'Aggiorna Home TV')
}
function appearance(a){
 for(const [key,name] of [['logo','Logo · URL HTTPS'],['background','Sfondo · URL HTTPS'],['banner','Banner di testo']])
  field(a,name,cfg[key]||'',key==='banner'?120:500,v=>cfg[key]=v);
 const pair=el('div',a,null,'pair');
 button(pair,'Natale',()=>{cfg.theme='red';cfg.banner='🎄 Gëzuar Krishtlindjet!';render()});
 button(pair,'28 novembre',()=>{cfg.theme='red';cfg.banner='🇦🇱 Gëzuar 28 Nëntorin!';render()});
 const group=card('Nomi e ordine delle categorie');
 sections.slice().sort(([x],[y])=>rank(x)-rank(y)).forEach(([id,label])=>{
  const row=el('div',group,null,'row');
  field(row,label,cfg.labels?.[id]||'',32,v=>{cfg.labels??={};if(v)cfg.labels[id]=v;else delete cfg.labels[id]});
  if(!sections.slice(0,3).some(s=>s[0]===id))button(row,'In cima',()=>{cfg.order=[id,...(cfg.order||[]).filter(k=>k!==id)];render()})
 });
 function rank(id){const i=cfg.order?.indexOf(id)??-1;return i<0?100:i}
 button(group,'Ordine originale',()=>{cfg.order=[];render()})
}
function task(parent,name,run){
 const b=button(parent,name,async()=>{
  if(!access){login(()=>b.click());return}
  b.disabled=true;const old=b.textContent;b.textContent='Attendi…';
  try{await run()}catch(e){alert(e.message)}finally{b.disabled=false;b.textContent=old}
 });return b
}
async function extra(index){
 if(!access){const a=card('Accesso GitHub');button(a,'Collega GitHub',()=>login(render));return}
 const note=card('Caricamento…');
 try{
  if(index===5){catalog??=await readFile('config.json');if(tab===index)channels()}
  if(index===6){
   const list=await gh('actions/workflows');
   if(tab!==index)return;
   for(const w of list.workflows){
    const a=card(w.name);
    link(a,'Cronologia ↗',w.html_url);
    const p=el('p',a,'Verifica in corso…');
    gh('actions/workflows/'+w.id+'/runs?per_page=1').then(r=>{
     const x=r.workflow_runs[0];p.textContent=x?(x.conclusion||x.status)+' · '+new Date(x.created_at).toLocaleString('it-IT'):'Nessuna esecuzione';
     if(x)link(a,'Dettagli e log ↗',x.html_url)
    }).catch(e=>p.textContent=e.message);
    if(w.path.endsWith('/release.yml'))button(a,'Apri aggiornamenti',()=>{tab=7;render()});
    else if(/\/(update-links|update_films|update_kosovatv|update_sports)\.yml$/.test(w.path))
     task(a,'Esegui',async()=>{if(confirm('Avviare '+w.name+' sul ramo main? Potrebbe modificare il catalogo.')){await gh('actions/workflows/'+w.id+'/dispatches',{ref:'main'});p.textContent='Richiesta inviata. Riapri la sezione per aggiornare.'}})
   }
  }
  if(index===7)release();
  if(index===8)historyPanel();
  note.remove()
 }catch(e){note.textContent=e.message}
}
function release(){
 const a=card('Versione attuale · '+snapshot.release);
 el('p',a,'Seleziona un APK release firmato. GitHub verifica la firma e legge versione e pacchetto dal file. La verifica riuscita pubblica automaticamente APK e update.json.');
 const file=el('input',a);file.type='file';file.accept='.apk';
 const notes=field(a,'Novità mostrate sulle TV','',2000,()=>{},true);
 const l=el('label',a),m=el('input',l);m.type='checkbox';l.append('Obbligatorio sulle versioni compatibili');
 const status=el('p',a);
 task(a,'Verifica e pubblica',async()=>{
  const apk=file.files[0];valid(apk&&apk.size<90*1024*1024&&apk.name.toLowerCase().endsWith('.apk')&&notes.value.trim(),'Scegli un APK sotto 90 MiB e compila le note');
  if(!confirm('Pubblicare '+apk.name+' per tutte le TV dopo la verifica?'+(m.checked?' Aggiornamento obbligatorio.':'')))return;
  status.textContent='Caricamento…';
  try{
   const blob=await gh('git/blobs',{content:encode(new Uint8Array(await apk.arrayBuffer())),encoding:'base64'});
   await gh('actions/workflows/release.yml/dispatches',{ref:'main',inputs:{blob:blob.sha,notes:notes.value,mandatory:String(m.checked)}});
   status.textContent='Verifica avviata. Controlla l’esito in Automazioni.'
  }catch(e){status.textContent='Invio non completato.';throw e}
 }).className='primary'
}
function downloadFile(a,name,data){
 const url=URL.createObjectURL(new Blob([bytes(data)],{type:'application/json'}));const x=link(a,'Scarica '+name,url);x.download=name;x.onclick=()=>setTimeout(()=>{x.remove();URL.revokeObjectURL(url)},5000)
}
function historyPanel(){
 for(const file of ['remote.json','config.json','update.json']){
  const a=card(file);
  task(a,'Carica cronologia',async()=>{
   const entries=await gh('commits?path='+file+'&per_page=15');
   const group=el('div',a);
   for(const item of entries){
    const r=el('div',group,null,'row');el('span',r,new Date(item.commit.author.date).toLocaleString('it-IT')+' · '+item.commit.message.slice(0,90));
    task(r,'Anteprima',async()=>{
     const old=await readFile(file,item.sha),preview=el('details',r);preview.open=true;
     el('summary',preview,item.sha.slice(0,7));el('pre',preview,JSON.stringify(old.data,null,2).slice(0,6000));downloadFile(preview,file,old.data);
     if(file==='remote.json')button(preview,'Ripristina come bozza',()=>{
      if(confirm('Sostituire la bozza Home? Controlla le differenze prima della pubblicazione.')){checkHome(old.data);cfg=old.data;tab=0;render()}
     });
     if(file==='config.json')task(preview,'Recupera TV, Italia e Big Brother',async()=>{
      if(!confirm('Caricare TV, Italia e Big Brother nella bozza? Le modifiche locali ai canali saranno sostituite.'))return;
      catalog=await readFile(file);
      for(const s of catalog.data.sections)if(['tv','italia','bbvk-group'].includes(s.id))s.items=old.data.sections.find(x=>x.id===s.id)?.items||s.items;
      dirtyCatalog=true;tab=5;render()
     })
    })
   }
  })
 }
}
// Keep images with the draft until the user publishes the catalog.
function logoPicker(box,next,input,save){
 const picker=el('input',el('label',box,'Carica logo da Foto o File'));
 picker.type='file';picker.accept='image/png,image/jpeg,image/webp,image/heic,image/heif';
 const preview=el('canvas',box,null,'logoPreview');preview.hidden=true;
 const info=el('p',box,'Fino a 12 MB. Il logo sarà pubblico solo dopo la pubblicazione dei canali.');
 info.role='status';
 function show(bitmap){
  const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height));
  preview.width=Math.max(1,Math.round(bitmap.width*scale));
  preview.height=Math.max(1,Math.round(bitmap.height*scale));
  preview.getContext('2d').drawImage(bitmap,0,0,preview.width,preview.height);
  preview.hidden=false
 }
 let pending=catalog.logos?.get(next.icon);
 if(pending){
  preview.width=pending.preview.width;preview.height=pending.preview.height;
  preview.getContext('2d').putImageData(pending.preview,0,0);preview.hidden=false
 }
 input.addEventListener('input',()=>{pending=null;picker.value='';preview.hidden=true;info.textContent='Verrà usato il link inserito.'});
 picker.onchange=async()=>{
  const file=picker.files[0];if(!file)return;
  picker.disabled=input.disabled=save.disabled=true;
  info.textContent='Preparazione del logo…';
  try{
   valid(file.size>0&&file.size<=12*1024*1024,'Scegli un file fino a 12 MB.');
   valid(/^image\/(png|jpeg|webp|heic|heif)$/i.test(file.type),'Formato non supportato. Prova PNG o JPG.');
   const bitmap=await createImageBitmap(file);
   try{show(bitmap)}finally{bitmap.close()}
   const png=await new Promise(resolve=>preview.toBlob(resolve,'image/png'));
   valid(png,'Immagine non leggibile.');
   const data=new Uint8Array(await png.arrayBuffer());
   const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
   const path='icon/uploads/'+Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')+'.png';
   pending={path,data,preview:preview.getContext('2d').getImageData(0,0,preview.width,preview.height)};
   next.icon=input.value='https://raw.githubusercontent.com/Tv-shqippp/tv-config-app/main/'+path;
   info.textContent='Logo pronto · '+preview.width+' × '+preview.height+' px. Salva in bozza per confermare.'
  }catch(e){
   picker.value='';preview.hidden=true;
   info.textContent=(e.name==='Error'?e.message:'Immagine non leggibile. Prova PNG o JPG.')+' Il link precedente resta invariato.'
  }finally{picker.disabled=input.disabled=save.disabled=false}
 };
 return ()=>{if(pending){catalog.logos??=new Map();catalog.logos.set(next.icon,pending)}}
}
async function publishCatalog(next,source){
 const used=new Set();
 function collect(items){for(const item of items||[]){if(item.icon)used.add(item.icon);collect(item.items)}}
 collect(next.sections);
 const logos=[...(source.logos||[])].filter(([url])=>used.has(url));
 if(!logos.length)return saveFile('config.json',next,source.sha,'Aggiorna catalogo canali');
 const head=(await gh('git/ref/heads/main')).object.sha;
 const base=(await gh('git/commits/'+head)).tree.sha;
 const files=(await gh('git/trees/'+base)).tree;
 valid(files.find(f=>f.path==='config.json')?.sha===source.sha,'Catalogo cambiato su GitHub. Ricarica prima di riprovare.');
 const tree=[];
 for(const [,logo] of logos){
  const blob=await gh('git/blobs',{encoding:'base64',content:encode(logo.data)});
  tree.push({path:logo.path,mode:'100644',type:'blob',sha:blob.sha})
 }
 const config=await gh('git/blobs',{encoding:'base64',content:encode(bytes(next))});
 tree.push({path:'config.json',mode:'100644',type:'blob',sha:config.sha});
 const updated=await gh('git/trees',{base_tree:base,tree});
 const commit=await gh('git/commits',{message:'Aggiorna canali e loghi TV',tree:updated.sha,parents:[head]});
 await gh('git/refs/heads/main',{sha:commit.sha,force:false},'PATCH');
 return {revision:config.sha,commit:commit.sha}
}
let region='tv',crumbs=[],query='';
function serverEditor(box,next){
 const rows=structuredClone(next.ohaServers||[]);
 if(next.type==='hls'&&next.url)rows.unshift({id:'hls-'+crypto.randomUUID(),directUrl:next.url,name:next.name});
 const area=el('div',box);
 el('p',box,'Il primo server ha la priorità. Usa solo indirizzi pubblici e stabili.');
 button(box,'+ Server',()=>{rows.push({id:'hls-'+crypto.randomUUID(),directUrl:'',name:''});draw()});
 if(!rows.length)rows.push({id:'hls-'+crypto.randomUUID(),directUrl:'',name:''});
 function draw(){
  area.replaceChildren();
  rows.forEach((s,i)=>{
   const card=el('div',area,null,'serverCard');
   const head=el('div',card,null,'row');
   el('strong',head,'Server '+(i+1));
   if(i)button(head,'↑',()=>{rows.splice(i,1);rows.splice(i-1,0,s);draw()}).ariaLabel='Alza server '+(i+1);
   button(head,'Rimuovi',()=>{rows.splice(i,1);draw()});
   const mode=el('select',card);
   mode.setAttribute('aria-label','Tipo server '+(i+1));
   for(const [id,title] of [['hls','HLS diretto'],['oha','OHA'],['bbvipal-1','BBVIPAL HD 1'],['bbvipal-2','BBVIPAL HD 2']])mode.add(new Option(title,id));
   mode.value=s.directUrl!=null?'hls':s.id.startsWith('bbvipal-')?s.id:'oha';
   mode.onchange=()=>{
    const id=mode.value;
    rows[i]=id==='hls'?{id:'hls-'+crypto.randomUUID(),name:'',directUrl:''}:
     id==='oha'?{id:'',name:''}:{id,name:'BBAL '+id.slice(-1)+' HD',provider:'BBVIPAL'};
    draw()
   };
   if(mode.value==='hls'){
    field(card,'URL HLS HTTPS',s.directUrl,2000,v=>s.directUrl=v);
    if(isRelay(s.directUrl))el('small',card,'KosovaTV aggiorna automaticamente questo indirizzo.');
   }else if(mode.value==='oha'){
    field(card,'ID numerico OHA',s.id,32,v=>s.id=v);
    field(card,'Nome esatto nel catalogo OHA',s.name,100,v=>s.name=v)
   }
  })
 }
 function isRelay(url){return /^https:\/\/kosovatv\.live\/api\/hls[\w]*\.php(?:\?|$)/.test(url)}
 draw();
 return ()=>{
  valid(rows.length,'Aggiungi almeno un server.');
  const seen=new Set();
  for(const s of rows){
   if(s.directUrl!=null){
    valid(/^https:\/\/[^\s/@]+\/[^\s?#]+\.m3u8(?:\?\S*)?$/i.test(s.directUrl)||isRelay(s.directUrl),'Inserisci un link HTTPS .m3u8 o un indirizzo KosovaTV.');
    const u=new URL(s.directUrl);
    valid(!u.username&&!u.password,'Il link non deve contenere credenziali.');
    s.name=next.name;
   }else if(!s.id.startsWith('bbvipal-'))valid(/^\d+$/.test(s.id)&&s.name,'Inserisci ID e nome OHA.');
   const key=s.directUrl||s.id;
   valid(!seen.has(key),'Server duplicato.');seen.add(key)
  }
  const [first,...backups]=rows;
  for(const key of ['pageUrl','url','backupUrl','referer','userAgent'])delete next[key];
  next.managedServers=true;
  if(first.directUrl){
   next.type='hls';next.url=first.directUrl;next.ohaServers=backups;
   if(isRelay(next.url))next.referer='https://kosovatv.live/'
  }else{
   next.type='oha_live';next.ohaServers=rows;
   next.pageUrl=first.id.startsWith('bbvipal-')?'https://s365z2.bbvipal.net/player'+first.id.slice(-1)+'.php':'https://oha.to/live/play/'+first.id
  }
 }
}
function channels(){
 const a=card('Catalogo · '+catalog.data.version);
 const root=catalog.data.sections.find(s=>s.id===region);
 let parent=root;
 for(const id of crumbs){const child=parent.items?.find(i=>i.id===id);if(!child){crumbs=[];parent=root;break}parent=child}
 const list=parent.items;
 const row=el('div',a,null,'pair');
 const bb=region==='bbvk-group';
 select(row,[['tv','Canali TV'],['italia','Italia'],['bbvk-group','Big Brother']].filter(([id])=>catalog.data.sections.some(s=>s.id===id)),region,v=>{region=v;crumbs=[];query=''});
 const save=task(row,'Pubblica canali',async()=>{
  valid(!changes().length||confirm('La bozza Home non verrà pubblicata. Continuare?'),'Salvataggio annullato');
  if(!confirm('Pubblicare canali e loghi nel repository pubblico tv-config-app?'))return;
  lock(true);
  try{
   const next=structuredClone(catalog.data);next.version=Number(next.version)+1;
   valid(Number.isInteger(next.version)&&next.version<=2147483647,'Versione catalogo non valida');
   const r=await publishCatalog(next,catalog);
   catalog={sha:r.revision,data:next};dirtyCatalog=false;alert('Catalogo pubblicato · '+r.commit.slice(0,7));render()
  }finally{lock(false)}
 });save.disabled=!dirtyCatalog;save.className='primary';
 if(dirtyCatalog)el('p',a,'Bozza canali non pubblicata. Le automazioni possono aggiornare le sorgenti dinamiche.');
 if(crumbs.length)button(a,'← Indietro',()=>{crumbs.pop();query='';render()});
 el('h4',a,parent.name||parent.title||region);
 const actions=el('div',a,null,'pair');
 function edit(item,add=false){
  const box=el('dialog',document.body);
  box.onclose=()=>box.remove();
  el('h2',box,add?'Nuova voce':'Modifica '+(item.name||item.title));
  const next=structuredClone(item);
  const fields=[['name','Nome'],['icon','Logo HTTPS']];
  if(!bb){
   if(next.type==='hls'||next.type==='audio'||next.url)fields.push(['url','URL diretto']);
   if(next.type==='hls')fields.push(['backupUrl','Server HTTPS di riserva']);
   if(next.pageUrl||next.type==='dynamic_hls')fields.push(['pageUrl','Pagina sorgente']);
  }
  const save=el('button',box,'Salva in bozza');
  let remember;
  for(const [k,name] of fields){
   const input=field(box,name,next[k]||(k==='name'?next.title:'')||'',k==='name'?80:2000,v=>next[k]=v);
   if(k==='icon')remember=logoPicker(box,next,input,save)
  }
  const saveServers=bb&&!next.items?serverEditor(box,next):null;
  const msg=el('p',box);msg.role='alert';
  button(box,'Annulla',()=>box.close());
  box.append(save);save.onclick=()=>{
   if(!next.name?.trim()&&!next.title){msg.textContent='Inserisci un nome';return}
   if(!bb&&add&&next.type==='hls'&&!next.url){msg.textContent='Inserisci il link del canale';return}
   for(const [k,label] of fields)if(k!=='name'&&item[k]!==next[k]&&next[k]&&!/^https:\/\/[^/\s]+(\/\S*)?$/i.test(next[k])){msg.textContent=label+' non valido';return}
   try{saveServers?.()}catch(e){msg.textContent=e.message;return}
   remember();
   if(add)list.push(next);else{const owner=findParent(root,item);owner[owner.indexOf(item)]=next}
   box.close();dirtyCatalog=true;query='';render()
  };box.showModal()
 }
 button(actions,'+ Canale',()=>edit({id:'tv-'+crypto.randomUUID(),type:'hls'},true));
 if(!bb)button(actions,'+ Categoria',()=>edit({id:'group-'+crypto.randomUUID(),type:'group',items:[]},true));
 const seen=new Map(),flat=[];
 function walk(entries){
  for(const v of entries){if(v.items)walk(v.items);else{
   flat.push(v);const key=v.url||v.pageUrl||v.name;
   seen.set(key,(seen.get(key)||0)+1)
  }}
 }
 walk(root.items);
 const dup=v=>seen.get(v.url||v.pageUrl||v.name)>1;
 el('p',a,flat.length+' voci · '+flat.filter(dup).length+' possibili duplicati');
 const result=el('div',a);
 const search=field(a,'Cerca anche nelle categorie',query,80,v=>{query=v;draw()});
 a.append(result);
 function draw(){
  result.replaceChildren();
  for(const item of (query?flat.filter(i=>(i.name||i.title||'').toLowerCase().includes(query.toLowerCase())):list)){
   const r=el('div',result,null,'row'),name=item.name||item.title||item.id;
   const owner=findParent(root,item);
   if(item.items)button(r,'▸ '+name,()=>{crumbs.push(item.id);render()});
   else el('span',r,name+(dup(item)?' · duplicato':''));
   button(r,'Modifica',()=>edit(item));
   if(!query&&list.indexOf(item)>0)button(r,'↑',()=>{const i=list.indexOf(item);list.splice(i,1);list.splice(i-1,0,item);dirtyCatalog=true;render()});
   const url=item.url||item.pageUrl;
   if(/^https:\/\//i.test(url||'')){
    link(r,'Apri ↗',url);
    link(r,'Verifica ↗',site+'status.html#'+encodeURIComponent(url))
   }
   if(!item.items?.length)button(r,'Elimina',()=>{if(confirm('Eliminare '+name+' dalla bozza?')){owner.splice(owner.indexOf(item),1);dirtyCatalog=true;render()}})
  }
 }
 function findParent(node,target){if(node.items.includes(target))return node.items;for(const child of node.items)if(child.items){const x=findParent(child,target);if(x)return x}}
 draw()
}
