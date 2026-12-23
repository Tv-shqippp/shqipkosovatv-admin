'use strict';
const $=id=>document.getElementById(id);
const paths={
 tv:'M2 5h20v13H2z M8 22h8 M12 18v4 M9 2l3 3 3-3',
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20 M12 2q-8 10 0 20 8-10 0-20',
 bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4z M10 20q2 3 4 0 M12 1v2',
 film:'M3 4h18v16H3z M7 4v16 M17 4v16 M3 9h4 M3 15h4 M17 9h4 M17 15h4',
 sport:'M6 3h12v5a6 6 0 0 1-12 0z M6 5H2q0 7 6 7 M18 5h4q0 7-6 7 M12 14v6 M7 21h10',
 theme:'M4 3h16v7H4z M20 6h2v8H12v3 M10 17h4v5h-4z',
 music:'M9 17V5l12-3v13 M9 17a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M21 15a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 play:'M6 3l15 9-15 9z', phone:'M6 2h12v20H6z M11 18h2',
 star:'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z'
};
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[name]);
 svg.append(path);return svg
}
document.querySelector('.brand b').append(icon('tv'));
const sections=[
 ['tv','Canali TV','tv'],['sport','Sport','sport'],['film-e-serie','Film e serie','film'],
 ['filma-dubluar','Film per bambini','star'],['filma-shqip','Serie albanesi','play'],
 ['muzike','Musica','music'],['italia','Italia','globe'],['bbvk-group','Big Brother VIP','tv'],
 ['lojra','Giochi','grid'],['dokumentare','Documentari','film'],['iphone-mirroring','Mirroring iPhone','phone'],['my-channels','I miei canali','star']
];
const pages=[
 ['grid','Sezioni','Gestisci le scorciatoie della Home. La manutenzione mostra un messaggio quando si apre una sezione.'],
 ['globe','Domini','Aggiorna gli indirizzi usati dai cataloghi sulle TV compatibili.'],
 ['bell','Annunci','Invia un avviso alla Home delle TV autorizzate.'],
 ['theme','Aspetto','Scegli il colore delle tre schede principali.'],
 ['star','Serie in evidenza','Porta le serie preferite all’inizio della riga albanese.'],...extraPages
];
let snapshot,cfg,tab=0,busy=false;
function el(tag,parent,text,cls){
 const node=document.createElement(tag);if(text!=null)node.textContent=text;
 if(cls)node.className=cls;parent.append(node);return node
}
function button(parent,name,action){const b=el('button',parent,name);b.onclick=action;return b}
function card(title){const a=el('article',$('editor'));el('h3',a,title);return a}
function field(parent,name,value,max,change,area=false){
 const l=el('label',parent,name),f=el(area?'textarea':'input',l);
 f.value=value;f.maxLength=max;if(area)f.rows=4;
 f.oninput=()=>{change(f.value.trim());update()};return f
}
function select(parent,items,current,change){
 const s=el('select',parent);
 for(const [id,title] of items)s.add(new Option(title,id));
 s.value=current;s.onchange=()=>{change(s.value);render()};return s
}
function status(id){return cfg.hiddenSections.includes(id)?'off':Object.hasOwn(cfg.maintenance,id)?'warn':'on'}
function render(){
 $('jump').value=String(tab);
 const editor=$('editor');editor.replaceChildren();
 $('title').textContent=pages[tab][1];$('subtitle').textContent=pages[tab][2];
 [...$('nav').children].forEach((b,i)=>b.classList.toggle('active',i===tab));
 if(tab>=5){extra(tab);update();return}
 if(tab===0){
  let group;
  sections.forEach(([id,label,image],i)=>{
   if(i===0||i===3)group=card(i===0?'Schede principali':'Altre sezioni');
   const row=el('div',group,null,'row');row.append(icon(image));el('span',row,label);
   const options=[['on','Attiva'],['warn','Manutenzione']];if(i>=3)options.push(['off','Nascosta']);
   const s=select(row,options,status(id),v=>{
    cfg.hiddenSections=cfg.hiddenSections.filter(k=>k!==id);
    if(v==='off')cfg.hiddenSections.push(id);
    if(v==='warn')cfg.maintenance[id]='Seksioni është në mirëmbajtje. Provo më vonë.';
    else delete cfg.maintenance[id]
   });
   s.className=status(id);s.setAttribute('aria-label',label);
   if(status(id)==='warn')field(group,'Messaggio per '+label,cfg.maintenance[id],400,v=>cfg.maintenance[id]=v)
  })
 }else if(tab===1){
  for(const [id,name,file] of [['filma24','Filma24','source.txt'],['streamingCommunity','Streaming Community','sc_domain.txt']]){
   const a=card(name);el('p',a,'Indirizzo da '+file+' · '+snapshot[id]);
   field(a,'Indirizzo alternativo',cfg.domains[id],250,v=>cfg.domains[id]=v).placeholder='https://…';
   el('p',a,'Lascia vuoto per usare '+file+'. '+(id==='filma24'?'Puoi indicare il dominio o la categoria per bambini.':'Inserisci solo il dominio.'))
  }
 }else if(tab===2){
  const a=card('Avviso all’apertura'),n=cfg.announcement;
  el('p',a,'Dopo la conferma sulla TV, lo stesso ID non viene mostrato di nuovo. Genera un nuovo ID per ripetere l’avviso.');
  field(a,'Titolo',n.title,100,v=>n.title=v);
  field(a,'Messaggio',n.message,800,v=>{n.message=v;if(v&&!n.id){n.id='tv-'+Date.now();id.value=n.id}},true);
  const id=field(a,'ID avviso',n.id,80,v=>n.id=v);
  const pair=el('div',a,null,'pair');
  button(pair,'Nuovo ID',()=>{n.id='tv-'+Date.now();render()});
  button(pair,'Rimuovi avviso',()=>{Object.assign(n,{id:'',title:'',message:''});render()})
 }else if(tab===3){
  const a=card('Tema della Home');
  select(a,[['default','Originale'],['red','Rosso'],['blue','Blu']],cfg.theme,v=>cfg.theme=v).ariaLabel='Tema';appearance(a)
 }else{
  const a=card('Ordine di visualizzazione'),list=cfg.featuredSeries;
  if(!list.length)el('p',a,'Ordine originale della TV. Aggiungi una serie per darle priorità.');
  list.forEach((id,i)=>{
   const row=el('div',a,null,'row');el('span',row,(i+1)+'. '+id);
   if(i)button(row,'↑',()=>{[list[i-1],list[i]]=[list[i],list[i-1]];render()});
   button(row,'Rimuovi',()=>{list.splice(i,1);render()})
  });
  const f=field(a,'Scegli o inserisci un ID già presente nella Home','',80,()=>{});
  f.setAttribute('list','series');const d=el('datalist',a);d.id='series';
  for(const id of ['edhe-malet-flasin','rrugt-e-lirise','bashkallajk','nusja-me-shkolle','logjikonomia'])el('option',d,id);
  button(a,'Aggiungi',()=>{const v=f.value.trim();if(/^[a-zA-Z0-9_-]+$/.test(v)&&!list.includes(v)){list.push(v);render()}else{f.setCustomValidity('ID duplicato o non valido');f.reportValidity();f.oninput=()=>f.setCustomValidity('')}})
 }
 update()
}
function changes(){
 const result=[];
 function compare(a,b,label){
  if(JSON.stringify(a)===JSON.stringify(b))return;
  if(a&&b&&typeof a==='object'&&!Array.isArray(a)){
   for(const k of new Set([...Object.keys(a),...Object.keys(b)]))compare(a[k],b[k],label?label+' · '+k:k)
  }else result.push([label,a,b])
 }
 compare(snapshot.config,cfg,'');return result
}
function update(){
 const count=changes().length;
 $('review').disabled=busy||!count;
 $('review').textContent='Rivedi Home';
 if(!busy)state((count||dirtyCatalog)?[count?'Home · '+count:'',dirtyCatalog?'Bozza canali':''].filter(Boolean).join(' / '):'Sincronizzato con GitHub',(count||dirtyCatalog)?'dirty':'ok');
 const p=$('preview');p.replaceChildren();p.className=cfg.theme;
 el('b',p,'Shqip & Kosova TV');
 const tiles=el('div',p,null,'tiles');
 sections.forEach(([id,label,image],i)=>{
  if(status(id)==='off')return;
  const tile=el(i<3?'div':'span',i<3?tiles:p,cfg.labels?.[id]||(i<3?['Kanale TV','Sport','Filma'][i]:label),i<3?'':'chip');
  if(i<3)tile.prepend(icon(image));if(status(id)==='warn')tile.classList.add('muted')
 });
 if(cfg.banner)el('div',p,cfg.banner);
 if(cfg.announcement.message){el('h4',p,cfg.announcement.title||'Njoftim');el('div',p,cfg.announcement.message)}
 $('totals').replaceChildren();
 for(const [id,t] of [['on','Attive'],['warn','Manutenzione'],['off','Nascoste']]){
  const item=el('div',$('totals'));el('b',item,sections.filter(([k])=>status(k)===id).length);el('span',item,t)
 }
}
function state(text,cls=''){$('state').textContent=text;$('state').className=cls}
function lock(value){
 busy=value;for(const id of ['editor','reload','cancel','publish','quit'])$(id).disabled=value;
 $('review').disabled=value||!cfg||!changes().length
}
async function request(path,data={}){return cloudRequest(path,data)}
async function load(){
 if(online&&!access)return login(load);
 if((dirtyCatalog||cfg&&changes().length)&&!confirm('Scartare le modifiche locali e ricaricare da GitHub?'))return;
 lock(true);state('Lettura da GitHub…');$('error').hidden=true;
 try{
  snapshot=await request('load');cfg=structuredClone(snapshot.config);catalog=null;dirtyCatalog=false;
  $('page').hidden=false;$('version').textContent=snapshot.release;$('notes').textContent=snapshot.notes;
  lock(false);render()
 }catch(e){lock(false);state('Sincronizzazione fallita');$('error').hidden=false;$('error').textContent=e.message;if(online&&!cfg){access='';login(load)}}
}
$('review').onclick=()=>{
 $('diff').replaceChildren();$('issue').textContent='';
 for(const [label,a,b] of changes()){
  const show=v=>Array.isArray(v)?v.join(', ')||'—':v||'—';
  el('h4',$('diff'),label);el('p',$('diff'),show(a)+' → '+show(b))
 }
 $('modal').showModal()
};
$('modal').oncancel=e=>{if(busy)e.preventDefault()};
$('cancel').onclick=()=>$('modal').close();
$('publish').onclick=async()=>{
 lock(true);$('issue').textContent='';$('publish').textContent='Pubblicazione…';
 try{
  const r=await request('publish',{revision:snapshot.revision,config:cfg});
  snapshot.config=structuredClone(cfg);snapshot.revision=r.revision;
  $('modal').close();state('Pubblicato · '+r.commit.slice(0,7),'ok')
 }catch(e){$('issue').textContent=e.message}
 finally{lock(false);$('publish').textContent='Salva e pubblica'}
};
$('reload').onclick=load;
$('quit').onclick=async()=>{
 if((dirtyCatalog||cfg&&changes().length)&&!confirm('Uscire senza pubblicare?'))return;
 if(online){access='';dirtyCatalog=false;cfg=null;location.reload();return}
 await request('quit');cfg=null;document.body.replaceChildren();el('h2',document.body,'Pannello chiuso. Puoi chiudere la scheda.')
};
window.onbeforeunload=e=>{if(dirtyCatalog||cfg&&changes().length){e.preventDefault();e.returnValue=''}};
pages.forEach(([image,name],i)=>{button($('nav'),name,()=>{if(cfg&&!busy){tab=i;render()}}).prepend(icon(image))});
if(online)$('quit').textContent='Esci';
const jump=el('select',document.querySelector('aside'));jump.id='jump';jump.setAttribute('aria-label','Menu');
pages.forEach(([,name],i)=>jump.add(new Option(name,i)));
jump.onchange=()=>{if(cfg&&!busy){tab=Number(jump.value);render()}};

if(window.top===window.self)load();
