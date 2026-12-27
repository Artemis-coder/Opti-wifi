import { createHash } from 'node:crypto';
import { ART, ART_DARK } from './art.ts';
import { INTERNET_MS, INTERNET_URL, PING_MS, PING_URL } from './diagnose.ts';
import { HOME, LOOKING, OOPS, OUTAGE, RETRY, RETRYING, TRY_KEY, TRY_MS } from './texts.ts';

const PAGES = 'optispace-pages-v1';

/**
 * Page de secours, gardée dans le navigateur par public/sw.js et montrée quand une page ne peut pas s'ouvrir et n'a pas
 * de copie. Un seul fichier qui ne demande rien au réseau : styles, dessins et script sont dedans.
 * Fabriquée par `npm run offline:page` ; un test vérifie que le fichier publié est à jour.
 *
 * public/sw.js pose data-outage="offline|down" selon ce qu'il a vu ; le script vérifie ensuite, comme diagnose.ts, et ne
 * donne une cause que lorsqu'elle est connue.
 */
export function offlinePage(): string {
  const words = JSON.stringify({ ...OUTAGE, looking: LOOKING });
  const art = (k: keyof typeof ART) => `<div class="art ${k}">${ART[k]}</div>`;
  return `<!doctype html>
<html lang="fr" data-outage="offline">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#1b3f2b">
<title>${OOPS} · OptiSpace</title>
<style>
:root{--fond:#f5f5f5;--texte:#18181b;--discret:#63636c;--accent:#358554;--survol:#2b6b45;--lien:#2b6b45}
@media (prefers-color-scheme:dark){:root{--fond:#060607;--texte:#fcfcfc;--discret:#b4b4bd;--accent:#358554;--survol:#2b6b45;--lien:#84c865;${ART_DARK}}}
*{box-sizing:border-box;margin:0}
body{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:40px 20px;background:var(--fond);color:var(--texte);font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;text-align:center;-webkit-font-smoothing:antialiased}
main{width:100%;max-width:384px;animation:up .35s cubic-bezier(.22,1,.36,1) backwards}
.art{display:none;max-width:240px;margin:0 auto}
[data-outage=offline] .offline,[data-outage=down] .down,[data-outage=page] .down,[data-outage=looking] .looking{display:block}
.art svg{display:block;width:100%;height:auto}
h1{margin-top:20px;font-size:20px;font-weight:600;line-height:1.25;letter-spacing:-.025em;text-wrap:balance;outline:0}
h1 b{display:block;margin-bottom:4px;font-size:30px;font-weight:700}
.why{margin-top:8px;font-size:15px;line-height:1.625;color:var(--discret);text-wrap:pretty}
button{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;max-width:240px;height:48px;margin-top:24px;border:0;border-radius:12px;background:var(--accent);color:#fff;font:500 16px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer;transition:background .15s,transform .15s}
@media (hover:hover){button:hover{background:var(--survol)}}
button:active{transform:scale(.97)}
button:focus-visible,a:focus-visible{outline:2px solid var(--lien);outline-offset:2px}
button[aria-disabled=true]{cursor:wait}
button svg{width:16px;height:16px}
button[aria-disabled=true] svg{animation:turn 1s linear infinite}
#home{display:inline-flex;align-items:center;min-height:48px;margin-top:8px;padding:0 16px;border-radius:12px;color:var(--lien);font-size:14px;font-weight:500;text-decoration:none}
#home[hidden]{display:none}
#home:hover{text-decoration:underline}
#again{min-height:20px;margin-top:8px;font-size:14px;line-height:20px}
@media (max-height:480px){body{padding:16px 20px}main{max-width:480px}.art{max-width:112px}h1{margin-top:8px}h1 b{font-size:24px}.why{margin-top:4px}button{margin-top:12px}#home{margin-top:4px}#again{margin-top:4px}}
@keyframes up{from{opacity:0;transform:translateY(10px)}}
@keyframes turn{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<main>
${art('offline')}
${art('down')}
${art('looking')}
<div aria-live="polite"><h1 tabindex="-1"><b>${OOPS}</b> <span id="title">${OUTAGE.offline.title}</span></h1><p class="why" id="why">${OUTAGE.offline.text}</p></div>
<button type="button" id="retry"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg><span>${RETRY}</span></button>
<div><a id="home" href="/dashboard" hidden>${HOME}</a></div>
<p id="again" role="status"></p>
</main>
<script>
(function(){
var words=${words},root=document.documentElement,button=document.getElementById("retry"),label=button.querySelector("span"),again=document.getElementById("again"),home=document.getElementById("home");
var running=false,loud=false,kept=false,here=location.pathname,first=root.dataset.outage;
function read(k){try{return sessionStorage.getItem(k)||""}catch(e){return ""}}
function write(k,v){try{sessionStorage.setItem(k,v)}catch(e){}}
// « Réessayer » a rechargé la page, et la revoici : le dire (même note que kept.ts)
var tried=read("${TRY_KEY}").split(" "),failed=tried[1]===here&&Date.now()-Number(tried[0])<${TRY_MS};
// OptiSpace répond mais pas cette page : espacer les rechargements automatiques, puis laisser la personne décider
var autos=read("optispace:oups-auto").split(" "),count=autos[1]===here&&Date.now()-Number(autos[0])<600000?Number(autos[2]):0;
// tableau de bord gardé sur l'appareil : il s'ouvre sans réseau
home.href=here.indexOf("/platform")===0?"/platform/dashboard":"/dashboard";
if(first==="offline"&&here!==home.pathname&&window.caches)caches.open("${PAGES}").then(function(c){return c.match(home.href)}).then(function(r){kept=!!r;links()}).catch(function(){});
function links(){home.hidden=!(kept&&root.dataset.outage==="offline")}
function ask(url,options,ms){
  var c=new AbortController(),t=setTimeout(function(){c.abort()},ms);
  options.signal=c.signal;options.cache="no-store";
  return fetch(url,options).finally(function(){clearTimeout(t)});
}
// rend null si OptiSpace répond, sinon "offline" ou "down"
function diagnose(){
  return ask("${PING_URL}",{},${PING_MS}).then(function(r){return r.status>=500?"down":null},function(){
    if(navigator.onLine===false)return "offline";
    return ask("${INTERNET_URL}",{mode:"no-cors",credentials:"omit",referrerPolicy:"no-referrer"},${INTERNET_MS}).then(function(){return "down"},function(){return "offline"});
  });
}
function show(k){
  root.dataset.outage=k;
  document.getElementById("title").textContent=words[k].title;
  document.getElementById("why").textContent=words[k].text;
  if(failed&&!loud)again.textContent=words[k].again||"";
  links();
}
function reopen(){
  // ouverte directement par son adresse : il n'y a pas de page à relancer
  if(here==="/hors-connexion.html")location.replace("/");else location.reload();
}
function waiting(on){button.setAttribute("aria-disabled",String(on));label.textContent=on?"${RETRYING}":"${RETRY}";if(on)again.textContent=""}
// lookOnly : dit seulement d'où vient le problème
function attempt(byHand,lookOnly){
  if(byHand){loud=true;failed=true;waiting(true);write("${TRY_KEY}",Date.now()+" "+here)}
  // un essai automatique est déjà parti : la personne attend son résultat
  if(running)return;
  running=true;
  diagnose().then(function(d){
    running=false;
    if(!d&&(loud||(count<5&&!lookOnly))){
      if(!loud)write("optispace:oups-auto",Date.now()+" "+here+" "+(count+1));
      return reopen();
    }
    if(loud){loud=false;waiting(false)}
    show(d||"page");
  });
}
button.addEventListener("click",function(){if(button.getAttribute("aria-disabled")!=="true")attempt(true)});
function quiet(){if(!document.hidden)attempt(false)}
window.addEventListener("online",quiet);
document.addEventListener("visibilitychange",quiet);
(function watch(){setTimeout(function(){quiet();watch()},(root.dataset.outage==="down"?30000:8000)*(1+count))})();
show(first==="down"?"down":navigator.onLine===false?"offline":"looking");
// une coupure d'un instant : la page se rouvre aussitôt, une seule fois
if(first!=="down")attempt(false,count>0);
(failed?button:document.querySelector("h1")).focus({preventScroll:true});
})();
</script>
</body>
</html>
`;
}

/** Version de la page : change dès que son contenu change, ce qui oblige les navigateurs à reprendre la nouvelle. */
export const pageVersion = (html: string): string => createHash('sha256').update(html).digest('hex').slice(0, 12);

/** Remet la version à sa place dans public/sw.js. */
export const withVersion = (sw: string, version: string): string =>
  sw.replace(/const SECOURS = 'secours-optispace-[^']*';/, `const SECOURS = 'secours-optispace-${version}';`);
