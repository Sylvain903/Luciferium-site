/* Nébula Création — moteur vidéo HTML5 V2 */
(() => {
"use strict";
const paths={play:"M8 5v14l11-7z",pause:"M6 5h4v14H6zm8 0h4v14h-4z",sound:"M3 9h4l5-4v14l-5-4H3zm12-3a8 8 0 0 1 0 12l-1.4-1.5a6 6 0 0 0 0-9z",mute:"M3 9h4l5-4v14l-5-4H3zm12-1 2.5 2.5L20 8l1.5 1.5L19 12l2.5 2.5L20 16l-2.5-2.5L15 16l-1.5-1.5L16 12l-2.5-2.5z",full:"M3 3h7v2H5v5H3zm11 0h7v7h-2V5h-5zM3 14h2v5h5v2H3zm16 0h2v7h-7v-2h5z",exit:"M8 3h2v7H3V8h5zm6 0h2v5h5v2h-7zM3 14h7v7H8v-5H3zm11 0h7v2h-5v5h-2z",loop:"M7 6h12l-3-3 1.4-1.4L23 7l-5.6 5.4L16 11l3-3H7a3 3 0 0 0-3 3H2a5 5 0 0 1 5-5zm10 12H5l3 3-1.4 1.4L1 17l5.6-5.4L8 13l-3 3h12a3 3 0 0 0 3-3h2a5 5 0 0 1-5 5z"};
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[n]+'"/></svg>';
const stamp=s=>Number.isFinite(s)?Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0"):"0:00";
function storageGet(k){try{return localStorage.getItem(k)}catch{return null}}
function storageSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const players=new Set();
function mount(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const source=root.dataset.src,poster=root.dataset.poster||"",autostart=root.dataset.autoplay==="true",name=root.dataset.title||"Vidéo Nébula Création";
 root.innerHTML='<div class="np-stage"><video playsinline preload="metadata"></video><button class="np-center" type="button" aria-label="Lire la vidéo"><span>'+icon("play")+'</span></button><div class="np-status" role="status" hidden></div></div><div class="np-controls"><input class="np-progress" type="range" min="0" max="1000" value="0" step="1" aria-label="Position de lecture"><div class="np-row"><div class="np-group"><button class="np-button np-toggle" type="button" aria-label="Lecture">'+icon("play")+'</button><button class="np-button np-mute" type="button" aria-label="Couper le son">'+icon("sound")+'</button><input class="np-volume" type="range" min="0" max="1" step=".05" aria-label="Volume"><span class="np-time">0:00 / 0:00</span></div><span class="np-signature"><b>NÉBULA</b> CRÉATION</span><div class="np-group"><button class="np-button np-loop" type="button" aria-label="Lecture en boucle" aria-pressed="false">'+icon("loop")+'</button><button class="np-button np-full" type="button" aria-label="Plein écran">'+icon("full")+'</button></div></div></div>';
 const q=s=>root.querySelector(s),v=q("video"),center=q(".np-center"),status=q(".np-status"),toggle=q(".np-toggle"),mute=q(".np-mute"),progress=q(".np-progress"),volume=q(".np-volume"),time=q(".np-time"),loop=q(".np-loop"),full=q(".np-full");
 v.src=source;if(poster)v.poster=poster;v.setAttribute("aria-label",name);v.loop=root.dataset.loop==="true";
 const saved=storageGet("nebula-player-volume-v1");v.volume=saved===null?0.8:Math.max(0,Math.min(1,Number(saved)||0));volume.value=v.volume;
 let idleTimer,noticeTimer,hasInteracted=false,autoPending=false,retrying=false;
 function pending(value){autoPending=value;root.classList.toggle("np-await-sound",value);if(value)wake()}
 function userChoice(){hasInteracted=true;pending(false);say("")}
 function playingNotice(){say(autoPending&&v.muted?"Vidéo en cours — activez le son avec le haut-parleur.":"")}
 function wake(){root.classList.remove("np-idle");clearTimeout(idleTimer);if(!v.paused)idleTimer=setTimeout(()=>root.classList.add("np-idle"),2600)}
 function say(msg,delay=0){clearTimeout(noticeTimer);status.textContent=msg;status.hidden=!msg;if(delay)noticeTimer=setTimeout(()=>status.hidden=true,delay)}
 function sync(){const playing=!v.paused&&!v.ended;root.classList.toggle("np-playing",playing);center.hidden=playing;toggle.innerHTML=icon(playing?"pause":"play");toggle.setAttribute("aria-label",playing?"Pause":"Lecture");mute.innerHTML=icon(v.muted||v.volume===0?"mute":"sound");mute.setAttribute("aria-label",v.muted?"Activer le son":"Couper le son");mute.setAttribute("aria-pressed",String(v.muted));volume.value=v.muted?0:v.volume;loop.setAttribute("aria-pressed",String(v.loop));time.textContent=stamp(v.currentTime)+" / "+stamp(v.duration);if(Number.isFinite(v.duration)&&v.duration>0){progress.value=Math.round(v.currentTime/v.duration*1000);progress.style.setProperty("--progress",progress.value/10+"%")}if(!playing)wake()}
 async function play(user=false){
  if(user){if(autoPending&&v.muted){v.muted=false;v.currentTime=0}userChoice()}
  try{await v.play();playingNotice();wake()}
  catch(e){
   if(e.name==="NotAllowedError"&&!user&&!hasInteracted){
    pending(true);v.muted=true;
    try{await v.play();playingNotice();wake()}
    catch{say("Cliquez sur Lecture pour démarrer la vidéo.")}
   }else if(e.name==="NotAllowedError"){say("Cliquez sur Lecture pour démarrer la vidéo.")}
   else if(e.name!=="AbortError"){say("Impossible de lire la vidéo. Vérifiez le fichier MP4.")}
   sync();
  }
 }
 async function retrySound(){
  if(!autoPending||hasInteracted||retrying)return;
  retrying=true;
  const wasMuted=v.muted;
  try{
   v.muted=false;await v.play();
   if(!hasInteracted){if(wasMuted)v.currentTime=0;pending(false);say("");wake()}
  }catch{
   if(!hasInteracted){v.muted=true;try{await v.play();playingNotice()}catch{say("Cliquez sur Lecture pour démarrer la vidéo.")}}
  }finally{retrying=false;sync()}
 }
 function flip(){if(v.paused||v.ended)play(true);else{userChoice();v.pause()}}
 center.addEventListener("click",flip);toggle.addEventListener("click",flip);v.addEventListener("click",flip);
 mute.addEventListener("click",()=>{const restart=autoPending&&v.muted;userChoice();v.muted=!v.muted;if(!v.muted&&v.volume===0)v.volume=.8;if(restart){v.currentTime=0;play(true)}sync();wake()});
 volume.addEventListener("input",()=>{userChoice();v.muted=false;v.volume=Number(volume.value);storageSet("nebula-player-volume-v1",v.volume);sync();wake()});
 progress.addEventListener("input",()=>{if(Number.isFinite(v.duration))v.currentTime=Number(progress.value)/1000*v.duration;sync();wake()});
 loop.addEventListener("click",()=>{v.loop=!v.loop;sync();wake()});
 full.addEventListener("click",async()=>{try{if(document.fullscreenElement===root)await document.exitFullscreen();else if(root.requestFullscreen)await root.requestFullscreen();else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();else say("Plein écran indisponible.",2500)}catch{say("Plein écran indisponible.",2500)}});
 document.addEventListener("fullscreenchange",()=>{const active=document.fullscreenElement===root;full.innerHTML=icon(active?"exit":"full");full.setAttribute("aria-label",active?"Quitter le plein écran":"Plein écran");wake()});
 for(const event of ["loadedmetadata","durationchange","timeupdate","volumechange","pause","ended"])v.addEventListener(event,sync);
 v.addEventListener("play",()=>{for(const other of players)if(other!==v)other.pause();sync();wake()});
 v.addEventListener("error",()=>{say("Vidéo indisponible.");sync()});
 v.addEventListener("waiting",()=>say("Chargement…"));v.addEventListener("playing",playingNotice);
 root.addEventListener("pointermove",wake);root.addEventListener("pointerdown",wake);root.addEventListener("focusin",wake);
 root.addEventListener("keydown",e=>{if(e.target!==root&&e.target!==v)return;if(e.code==="Space"){e.preventDefault();flip()}else if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();v.currentTime=Math.max(0,Math.min(v.duration||0,v.currentTime+(e.key==="ArrowRight"?5:-5)))}});
 root.tabIndex=0;root.setAttribute("role","region");root.setAttribute("aria-label",name);
 players.add(v);sync();if(autostart)play();
 // An explicit gesture on the page can unlock audible playback, without overriding an intentional pause.
 function unlock(e){if(root.contains(e.target)||e.target.closest?.("button,a,input,select,textarea,.ad-area"))return;retrySound()}
 document.addEventListener("click",unlock);
 root.nebulaPlayer={play:()=>play(true),pause:()=>{userChoice();v.pause()},video:v};
 // Consentement publicitaire indépendant du lecteur : après un choix, retenter le son.
 // Le lecteur fonctionne aussi si Google est absent ou si les publicités sont refusées.
 if(autostart&&root.dataset.consentRetry==="true"){
  let attempts=0;
  function connectConsent(){
   if(typeof window.__tcfapi==="function"){
    try{window.__tcfapi("addEventListener",2,(data,ok)=>{
     if(ok&&data?.eventStatus==="useractioncomplete")retrySound();
    });return}catch{}
   }
   if(++attempts<120)setTimeout(connectConsent,500);
  }
  connectConsent();
 }
}
window.NebulaPlayer={mount};
function init(){document.querySelectorAll(".nebula-player").forEach(mount)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
