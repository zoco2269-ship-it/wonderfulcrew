const puppeteer=require('puppeteer-core');const CH='C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{await wait(85000);
const b=await puppeteer.launch({executablePath:CH,headless:'new',args:['--no-sandbox','--hide-scrollbars']});const p=await b.newPage();
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('wc_user',JSON.stringify({email:'demo@wonderfulcrew.com',id:'demo',name:'Demo'}));localStorage.setItem('wc_profile_done','1');localStorage.setItem('wc_profile_check_at',String(Date.now()));}catch(e){}});
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true});
await p.goto('https://www.wonderfulcrew.com/landing?t='+Date.now(),{waitUntil:'networkidle2',timeout:60000});
await wait(6000);
// top (nav+banner+hero)
await p.screenshot({path:'images/_mob_top.png',clip:{x:0,y:0,width:390,height:900}});
// makeup card: find iframe, screenshot its card
const box=await p.evaluate(()=>{const ifr=[...document.querySelectorAll('iframe')].find(f=>f.src.includes('image-check'));if(!ifr)return null;const card=ifr.closest('.card');const r=(card||ifr).getBoundingClientRect();window.scrollBy(0,r.top-20);return true;});
await wait(800);
const box2=await p.evaluate(()=>{const ifr=[...document.querySelectorAll('iframe')].find(f=>f.src.includes('image-check'));const card=ifr.closest('.card');const r=card.getBoundingClientRect();let innerScroll=false;try{const d=ifr.contentDocument;innerScroll=d.body.scrollHeight>d.documentElement.clientHeight+4;}catch(e){}return {top:Math.round(r.top),h:Math.round(r.height),innerScroll,ifh:ifr.getBoundingClientRect().height};});
console.log('makeup',JSON.stringify(box2));
await p.screenshot({path:'images/_mob_makeup.png',clip:{x:0,y:Math.max(0,box2.top-10),width:390,height:Math.min(880,box2.h+20)}});
console.log('saved');await b.close();console.log('DONE');})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
