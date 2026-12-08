const puppeteer=require('puppeteer-core');
const CH='C:/Program Files/Google/Chrome/Application/chrome.exe';
const fs=require('fs');
const F="'Malgun Gothic','Noto Sans KR',Arial,sans-serif";
const durl=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const FEATS=[
 ['면접 사진 만들기','셀카 한 장이면 합격 증명사진','images/blog-photocard.png'],
 ['메이크업 컬러 찾기','내 얼굴에 립·아이섀도 직접 발라보기','images/shot-makeup.png'],
 ['AI 실시간 이미지 분석','미소·시선을 점수로 실시간 코칭','images/blog-smile-pair.png'],
 ['영문 CV 메이커','몇 분이면 완성되는 승무원 이력서','images/blog-cv-maker.png'],
 ['영상 면접 · 스몰톡','면접관과 마주 보며 실시간 분석','images/blog-video-crop.png'],
 ['롤플레이 · 상황 대응','돌발 상황을 영어로 실시간 응대','images/shot-roleplay.png'],
 ['그룹 디스커션','항공사별 실전 토론을 미리','images/shot-discussion-live.png'],
 ['워드슈팅','60초 즉석 영어 발표로 순발력','images/shot-wordshooting.png'],
 ['영어 테스트','어휘·독해로 실전 영어 점검','images/shot-english.png'],
 ['파이널 · 종합 분석','실전처럼 답하고 리포트까지','images/shot-final-live.png'],
 ['성장 리포트','매일의 연습이 그래프로 쌓여요','images/shot-progress-card.png'],
];
function card(t,s,img,idx){
 return '<div style="width:1080px;height:1080px;box-sizing:border-box;background:linear-gradient(160deg,#0B1222,#131E3A);font-family:'+F+';padding:44px 46px 36px;display:flex;flex-direction:column;">'
 +'<div style="text-align:center;letter-spacing:.4em;font-size:23px;font-weight:800;color:#D8B75A;">WONDERFULCREW</div>'
 +'<div style="text-align:center;color:#fff;font-weight:800;font-size:'+(t.length>9?52:60)+'px;margin-top:22px;line-height:1.15;">'+t+'</div>'
 +'<div style="text-align:center;color:#C9B37A;font-size:27px;font-weight:600;margin-top:14px;">'+s+'</div>'
 +'<div style="flex:1;margin-top:26px;background:#FBF8F0;border-radius:28px;display:flex;align-items:center;justify-content:center;padding:26px;box-shadow:0 14px 40px rgba(0,0,0,.35);overflow:hidden;">'
   +'<img src="'+durl(img)+'" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:12px;display:block;">'
 +'</div>'
 +'<div style="display:flex;justify-content:space-between;align-items:center;margin-top:20px;"><span style="color:#8892AC;font-size:21px;font-weight:600;">wonderfulcrew.com</span><span style="color:#8892AC;font-size:22px;font-weight:800;">'+(idx<9?'0':'')+(idx+1)+' / 11</span></div>'
 +'</div>';
}
(async()=>{
 const b=await puppeteer.launch({executablePath:CH,headless:'new',args:['--no-sandbox']});
 const p=await b.newPage();
 await p.setViewport({width:1080,height:1080,deviceScaleFactor:2});
 for(let i=0;i<FEATS.length;i++){
   const [t,s,img]=FEATS[i];
   await p.setContent('<body style="margin:0">'+card(t,s,img,i)+'</body>');
   await p.evaluate(async()=>{await Promise.all([...document.images].map(x=>x.decode().catch(()=>{})));});
   await wait(200);
   const el=await p.$('body>div');
   const out='insta/feat-'+(i<9?'0':'')+(i+1)+'.png';
   await el.screenshot({path:out});
   console.log('DONE',out,t);
 }
 await b.close();
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
