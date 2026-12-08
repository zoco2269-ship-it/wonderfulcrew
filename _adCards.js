const puppeteer=require('puppeteer-core');
const fs=require('fs');
const CH='C:/Program Files/Google/Chrome/Application/chrome.exe';
const F="'Malgun Gothic','Noto Sans KR',Arial,sans-serif";
const durl=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
const IMG='border-radius:18px;display:block;box-shadow:0 12px 36px rgba(26,35,64,.16);background:#fff;';

function frame(title,body){
 return '<div style="width:1080px;height:1080px;box-sizing:border-box;background:linear-gradient(160deg,#FFFDF8 0%,#FBF4E6 55%,#F3E6CC 100%);font-family:'+F+';padding:56px 40px 40px;display:flex;flex-direction:column;">'
 +'<div style="text-align:center;letter-spacing:.42em;font-size:22px;font-weight:800;color:#C9A84C;">WONDERFULCREW</div>'
 +'<div style="text-align:center;color:#1A2340;font-weight:800;font-size:58px;margin-top:20px;line-height:1.2;letter-spacing:-1px;">'+title+'</div>'
 +'<div style="flex:1;display:flex;align-items:center;justify-content:center;gap:20px;min-height:0;margin-top:28px;">'+body+'</div>'
 +'<div style="text-align:center;margin-top:24px;color:#A88A3E;font-size:22px;font-weight:700;letter-spacing:.06em;">wonderfulcrew.com</div>'
 +'</div>';
}

const T1='면접사진 · <span style="color:#C9A84C">메이크업 컬러</span>';
function frameV(title,body,closing){
 return '<div style="width:1080px;height:1080px;box-sizing:border-box;background:linear-gradient(160deg,#FFFDF8 0%,#FBF4E6 55%,#F3E6CC 100%);font-family:'+F+';padding:50px 40px 34px;display:flex;flex-direction:column;align-items:center;">'
 +'<div style="letter-spacing:.42em;font-size:24px;font-weight:800;color:#C9A84C;">WONDERFULCREW</div>'
 +'<div style="color:#1A2340;font-weight:800;font-size:64px;margin-top:12px;line-height:1.2;letter-spacing:-1px;">'+title+'</div>'
 +'<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;margin-top:22px;">'+body+'</div>'
 +(closing?'<div style="margin-top:22px;color:#1A2340;font-size:40px;font-weight:800;letter-spacing:-.5px;">'+closing+'</div>':'')
 +'<div style="margin-top:'+(closing?8:20)+'px;color:#A88A3E;font-size:30px;font-weight:800;letter-spacing:.06em;">wonderfulcrew.com</div>'
 +'</div>';
}
function frameH(title,body){
 return '<div style="width:1080px;height:1080px;box-sizing:border-box;background:linear-gradient(160deg,#FFFDF8 0%,#FBF4E6 55%,#F3E6CC 100%);font-family:'+F+';padding:0 24px;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;">'
 +'<div style="text-align:center;"><div style="letter-spacing:.42em;font-size:30px;font-weight:800;color:#C9A84C;">WONDERFULCREW</div>'
 +'<div style="color:#1A2340;font-weight:800;font-size:76px;margin-top:20px;line-height:1.2;letter-spacing:-1.5px;">'+title+'</div></div>'
 +'<div style="display:flex;align-items:center;justify-content:center;gap:16px;">'+body+'</div>'
 +'<div style="color:#A88A3E;font-size:36px;font-weight:800;letter-spacing:.06em;">wonderfulcrew.com</div>'
 +'</div>';
}

function photo(src,css){
 return '<div style="position:absolute;'+css+'border-radius:20px;overflow:hidden;border:8px solid #fff;box-shadow:0 26px 50px -16px rgba(4,60,58,.55);background:#fff;"><img src="'+durl(src).replace('image/png','image/jpeg')+'" style="width:100%;height:100%;object-fit:cover;object-position:center 15%;display:block;"></div>';
}
const COVER='<div style="width:1080px;height:1080px;box-sizing:border-box;position:relative;overflow:hidden;background:linear-gradient(150deg,#1BB3AE 0%,#14A3A0 50%,#0E8E8B 100%);font-family:'+F+';">'
 +'<div style="position:absolute;top:52px;left:0;right:0;text-align:center;">'
 +'<div style="letter-spacing:.42em;font-size:24px;font-weight:700;color:#FFE08A;font-family:Georgia,serif;">WONDERFULCREW</div>'
 +'<div style="color:#fff;font-weight:800;font-size:80px;margin-top:10px;line-height:1.2;letter-spacing:-1.5px;">AI로 <span style="color:#FFD45C">승무원 합격</span>하기!</div>'
 +'<div style="color:#E6FAF8;font-size:30px;font-weight:600;margin-top:18px;">면접사진부터 실전 면접까지, 한 곳에서 AI로 완성</div>'
 +'</div>'
 +photo('images/advisor-cathay.jpg','width:300px;height:400px;left:28px;top:400px;transform:rotate(-10deg);')
 +photo('images/advisor-emirates.jpg','width:320px;height:425px;left:385px;top:440px;transform:rotate(5deg);')
 +photo('images/advisor-qatar.jpg','width:295px;height:395px;right:30px;top:375px;transform:rotate(-5deg);')
 +'<div style="position:absolute;bottom:48px;left:0;right:0;text-align:center;color:#fff;font-size:36px;font-weight:800;letter-spacing:.06em;">wonderfulcrew.com</div>'
 +'</div>';

function crop(src,x,y,w,h,W,radius){
 const s=W/w;
 return '<div style="position:relative;overflow:hidden;width:'+W+'px;height:'+Math.round(h*s)+'px;border-radius:'+radius+'px;box-shadow:0 12px 36px rgba(26,35,64,.16);flex:none;">'
 +'<img src="'+durl(src)+'" style="position:absolute;left:'+(-x*s)+'px;top:'+(-y*s)+'px;width:'+(1080*s)+'px;max-width:none;display:block;"></div>';
}
const VID='images/ad-src-video.png', SML='images/ad-src-smile.png';
const ONLY=process.argv[2];
const CARDS=[
 ['ad-00-cover',COVER],
 ['ad-04-final',frameV('파이널 면접 · <span style="color:#C9A84C">그룹 디스커션</span>',
   crop('images/ad-src-final.png',32,337,1016,564,650,18)
  +crop('images/ad-src-disc.png',32,337,1016,564,650,18),
   '승무원 준비는 <span style="color:#C9A84C">원더풀크루</span>에서')],
 ['ad-03-video',frameV('영상 면접 · <span style="color:#C9A84C">AI 이미지 분석</span>',
   crop(VID,32,388,1016,462,820,18)
  +'<div style="display:flex;gap:14px;">'+crop(SML,66,387,465,445,403,14)+crop(SML,549,387,465,445,403,14)+'</div>')],
 ['ad-01-vertical',frameV(T1,
   '<img src="'+durl('images/blog-photocard.png')+'" style="width:652px;'+IMG+'">'
  +'<img src="'+durl('images/ad-makeup-crop.png')+'" style="width:652px;'+IMG+'">')],
 ['ad-01-horizontal',frameH(T1,
   '<img src="'+durl('images/blog-photocard.png')+'" style="height:334px;'+IMG+'">'
  +'<img src="'+durl('images/shot-makeup.png')+'" style="height:334px;'+IMG+'">')],
 ['ad-01',frame('면접사진 · <span style="color:#C9A84C">메이크업 컬러</span>',
   '<img src="'+durl('images/blog-photocard.png')+'" style="height:322px;'+IMG+'">'
  +'<img src="'+durl('images/shot-makeup.png')+'" style="height:322px;'+IMG+'">')],
 ['ad-02',frame('승무원 <span style="color:#C9A84C">이력서 템플릿</span>',
   '<img src="'+durl('images/blog-cv-maker.png')+'" style="max-width:100%;max-height:100%;'+IMG+'">')],
];

(async()=>{
 fs.mkdirSync('ad',{recursive:true});
 const b=await puppeteer.launch({executablePath:CH,headless:'new',args:['--no-sandbox']});
 const p=await b.newPage();
 await p.setViewport({width:1080,height:1080,deviceScaleFactor:1});
 for(const [name,html] of CARDS){
   if(ONLY&&!name.startsWith(ONLY))continue;
   await p.setContent('<body style="margin:0">'+html+'</body>');
   await p.evaluate(async()=>{await Promise.all([...document.images].map(x=>x.decode().catch(()=>{})));});
   const el=await p.$('body>div');
   await el.screenshot({path:'ad/'+name+'.png'});
   console.log('DONE ad/'+name+'.png');
 }
 await b.close();
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
