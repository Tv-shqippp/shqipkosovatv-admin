'use strict';
const result=document.getElementById('result'),btn=document.getElementById('test');
try{
 const u=new URL(decodeURIComponent(location.hash.slice(1)));
 history.replaceState(null,'',location.pathname);
 if(window.top!==window.self||u.protocol!=='https:'||u.username||u.password||u.port||!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(u.hostname)||/\.(local|internal|localhost)$/.test(u.hostname))throw Error();
 document.getElementById('site').textContent=u.hostname;
 btn.disabled=false;
 btn.onclick=async()=>{
  btn.disabled=true;result.textContent='Verifica…';
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  try{
   const r=await fetch(u,{method:'HEAD',credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});
   result.textContent='HTTP '+r.status+(r.ok?' · Risposta ricevuta':' · Il server ha rifiutato il controllo o segnalato un errore.')
  }catch{result.textContent='Esito sconosciuto. Il sito potrebbe bloccare le richieste da altre pagine, reindirizzare o non rispondere.'}
  finally{clearTimeout(timer);btn.disabled=false}
 }
}catch{result.textContent='Indirizzo non supportato.'}
