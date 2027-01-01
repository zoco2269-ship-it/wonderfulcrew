const fs=require('fs');const P=process.cwd()+'/';
// var NAME = [..] 또는 {..} 를 괄호 짝으로 잘라 읽는다
function lit(s,i){const o=s[i],c=o=='['?']':'}';let d=0,q='';for(let k=i;k<s.length;k++){const h=s[k];if(q){if(h=='\\')k++;else if(h==q)q='';continue}if(h=='/'&&s[k+1]=='/'){k=s.indexOf('\n',k);continue}if(h=='"'||h=="'"||h=='`'){q=h;continue}if(h==o)d++;else if(h==c&&!--d)return s.slice(i,k+1)}}
const get=(f,re)=>{const s=fs.readFileSync(P+f,'utf8'),o=[];for(const m of s.matchAll(re)){const i=m.index+m[0].length-1;try{o.push([m[1]||'',(0,eval)('('+lit(s,i)+')')])}catch(e){o.push([m[1],'ERR '+e.message])}}return o};
const strs=v=>typeof v=='string'?[v]:Array.isArray(v)?v.flatMap(strs):v&&typeof v=='object'?Object.values(v).flatMap(strs):[];const opn=v=>Array.isArray(v)?v.flatMap(opn):v&&typeof v=='object'?(v.opener?[v.opener]:Object.values(v).flatMap(opn)):[];
const out=new Map(),add=(t,l,g,src)=>{t=t.substring(0,500);const k=t+'|'+l+'|'+g;if(!out.has(k))out.set(k,{t,l,g,src})};const B=['female','male'];
for(const f of['final.html','final-en.html'])for(const[,v]of get(f,/var (AIRLINE_QS)\s*=\s*\{/g))strs(v).forEach(t=>B.forEach(g=>add(t,'en-GB',g,'final')));
for(const f of['roleplay-practice.html','roleplay-practice-en.html'])for(const[n,v]of get(f,/var ([A-Z_0-9]+)\s*=\s*[\[{]/g)){if(typeof v=='string'){console.error(f,n,v);continue}(n=='OPENERS'?strs(v):opn(v)).forEach(t=>B.forEach(g=>add(t,'en-GB',g,'role-'+n)))}
for(const f of['roleplay-practice.html','roleplay-practice-en.html'])for(const[,v]of get(f,/var (SCENARIO_SETS)\s*=\s*\{/g)){if(typeof v=='string'){console.error(f,v);continue}for(const[k,a]of Object.entries(v)){if(/medical/.test(k))continue;a.forEach(it=>it.o&&B.forEach(g=>add(it.o,'en-GB',g,'set-'+k)))}}
for(const[n,v]of get('roleplay-practice-ko.html',/var ((?:HOTEL_)?OPENERS)\s*=\s*[\[{]/g))strs(v).forEach(t=>B.forEach(g=>add(t,'ko-KR',g,'roleko')));
for(const f of['discussion2.html','discussion2-en.html','discussion-general.html','discussion-general-en.html'])for(const[,v]of get(f,/var (openers)\s*=\s*\{/g))strs(v).forEach(t=>add(t,'en-GB','female','disc'));
add("Good morning! Welcome to our Open Day. I'm so glad you came. Whenever you're ready, just say hello.","en-GB","female","hello");
module.exports=[...out.values()];if(require.main===module){const c={};let ch=0;for(const x of module.exports){c[x.src]=(c[x.src]||0)+1;ch+=x.t.length}console.log(c,module.exports.length,'글자',ch)}
