const fs=require('fs');
const f='blog-drafts.html';
let h=fs.readFileSync(f,'utf8');
const art=fs.readFileSync('_post13.html','utf8').trim();

// 1) 기존 post13 article 교체
const s=h.indexOf('<article id="post13">');
const e=h.indexOf('</article>', s)+'</article>'.length;
if(s<0||e<0){console.log('post13 못찾음');process.exit(1);}
h=h.slice(0,s)+art+h.slice(e);

// 2) CSS 주입 (이미 있으면 스킵)
const CSS=`
/* ===== post13 랜딩 패리티 ===== */
:root{--gold-l:#E8C96A;--navy-2:#243056;}
#post13 .lp-sched{display:inline-block;background:#fff;border:1.6px solid var(--gold);color:var(--navy);font-family:'Noto Sans KR',sans-serif;font-weight:800;font-size:1rem;padding:11px 22px;border-radius:24px;box-shadow:0 8px 20px -12px rgba(201,168,76,.6);}
#post13 .lp-cta{display:inline-flex;align-items:center;gap:9px;padding:15px 34px;border-radius:28px;background:linear-gradient(135deg,var(--gold-l),var(--gold));color:#fff !important;font-family:'Noto Sans KR',sans-serif;font-size:1.05rem;font-weight:800;text-decoration:none;}
#post13 .lp-crew{position:relative;width:100%;max-width:560px;height:280px;margin:22px auto 26px;}
#post13 .lp-crew .hc{position:absolute;border-radius:16px;overflow:hidden;border:5px solid #fff;box-shadow:0 22px 46px -14px rgba(26,35,64,.55);background:#0B1222;}
#post13 .lp-crew .hc img{width:100%;height:100%;object-fit:cover;object-position:center 15%;display:block;border-radius:0;box-shadow:none;}
#post13 .lp-crew .hc-a{width:168px;height:224px;left:0;top:40px;transform:rotate(-10deg);}
#post13 .lp-crew .hc-b{width:182px;height:240px;left:50%;top:2px;transform:translateX(-50%) rotate(7deg);}
#post13 .lp-crew .hc-c{width:162px;height:216px;right:0;top:28px;transform:rotate(-5deg);}
@media(max-width:600px){#post13 .lp-crew{height:200px;max-width:360px;}#post13 .lp-crew .hc-a{width:112px;height:150px;top:32px;}#post13 .lp-crew .hc-b{width:122px;height:162px;}#post13 .lp-crew .hc-c{width:108px;height:144px;top:22px;}}
#post13 .vis-shot{border-radius:12px;overflow:hidden;margin:22px 0;background:#fff;border:1px solid var(--line);}
#post13 .vis-shot img{width:100%;height:auto;display:block;border-radius:0;box-shadow:none;}
#post13 .vis-video{border-radius:12px;overflow:hidden;margin:22px 0;background:#fff;border:1px solid var(--line);aspect-ratio:830/298;}
#post13 .vis-video img{width:100%;height:100%;object-fit:cover;object-position:top;display:block;border-radius:0;box-shadow:none;}
#post13 .vis-pair{display:flex;gap:12px;margin:22px 0;}
#post13 .vis-pair figure{flex:1;margin:0;}
#post13 .vis-pair .lab{display:block;font-family:'Noto Sans KR',sans-serif;font-size:.82rem;font-weight:800;color:#fff;padding:7px 0;border-radius:12px 12px 0 0;text-align:center;}
#post13 .vis-pair .lab.a{background:var(--navy);}#post13 .vis-pair .lab.b{background:#9A928A;}
#post13 .vis-pair img{width:100%;height:auto;display:block;border-radius:0 0 12px 12px;box-shadow:none;}
#post13 .vis-photocard{position:relative;aspect-ratio:11/6;border-radius:12px;overflow:hidden;margin:22px 0;background:#fff;display:flex;border:1px solid var(--line);}
#post13 .vis-photocard .mk-half{position:relative;width:50%;height:100%;overflow:hidden;}
#post13 .vis-photocard .mk-half img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 16%;border-radius:0;box-shadow:none;}
#post13 .vis-photocard .mk-half:nth-child(1) img{transform:scale(.88);transform-origin:center 30%;}
#post13 .vis-photocard .mk-half:nth-child(2) img{object-position:center 40%;transform:scale(.85);transform-origin:center 46%;}
#post13 .vis-photocard .mk-lab{position:absolute;top:10px;font-family:'Noto Sans KR',sans-serif;font-size:.72rem;font-weight:800;color:#fff;background:rgba(0,0,0,.55);padding:4px 11px;border-radius:9px;z-index:2;}
#post13 .vis-photocard .mk-lab.b{left:10px;}#post13 .vis-photocard .mk-lab.a{right:10px;}
#post13 .card-note{font-family:'Noto Sans KR',sans-serif;font-size:.95rem;color:#5f584c;line-height:1.85;margin:14px 0 8px;padding:16px 18px;background:#FBF6E9;border-radius:12px;}
#post13 .card-note b{display:block;color:var(--navy);font-weight:800;font-size:.95rem;margin-bottom:6px;}
#post13 .vis-cv{border-radius:12px;overflow:hidden;margin:22px 0;display:flex;background:#fff;border:1px solid var(--line);font-family:'Noto Sans KR',sans-serif;}
#post13 .vis-cv .cv-side{width:33%;background:#A9744F;color:#fff;padding:19px 13px;text-align:center;}
#post13 .vis-cv .cv-photo{width:96px;height:120px;border-radius:8px;border:2px solid rgba(255,255,255,.9);background:rgba(255,255,255,.18) url('images/cv-face.png') center 20%/cover;margin:0 auto 10px;}
#post13 .vis-cv .cv-name{font-size:15px;font-weight:800;letter-spacing:.05em;line-height:1.1;}
#post13 .vis-cv .cv-title{font-size:9px;letter-spacing:.16em;color:rgba(255,255,255,.85);margin-top:3px;}
#post13 .vis-cv .cv-csec{font-size:10px;font-weight:800;letter-spacing:.1em;margin:13px 0 6px;border-top:1px solid rgba(255,255,255,.32);padding-top:10px;text-align:left;}
#post13 .vis-cv .cv-cl{font-size:9.5px;color:rgba(255,255,255,.92);margin-bottom:5px;text-align:left;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#post13 .vis-cv .cv-main{flex:1;padding:19px 17px;color:#333;text-align:left;overflow:hidden;}
#post13 .vis-cv .cv-mh{font-size:12px;font-weight:800;letter-spacing:.06em;color:#A9744F;border-bottom:1px solid #eee3d4;padding-bottom:5px;margin:0 0 6px;}
#post13 .vis-cv .cv-mt{font-size:12px;font-weight:700;color:#2f2f2f;line-height:1.2;}
#post13 .vis-cv .cv-ms{font-size:10px;color:#8a8a8a;margin:2px 0 12px;line-height:1.25;}
#post13 .vis-cv .cv-desc{font-size:9.5px;color:#807a70;line-height:1.4;margin:3px 0 11px;}
#post13 .vis-cv .cv-chips{display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;}
#post13 .vis-cv .cv-chips span{font-size:7.8px;font-weight:700;color:#7a531f;background:#F3E7C4;border:1px solid #d9b96a;border-radius:6px;padding:3px 8px;line-height:1;}
#post13 .vis-block{background:#FBF6E9;border-radius:12px;padding:22px 18px;margin:22px 0;text-align:center;}
#post13 .vb-et-title{font-family:'Noto Serif KR',serif;font-size:1.15rem;font-weight:700;color:var(--navy);margin-bottom:14px;}
#post13 .vb-et-title small{font-size:.85rem;color:var(--gold);}
#post13 .vb-et-row{display:flex;gap:12px;}
#post13 .vb-et-box{flex:1;background:#fff;border:1.5px solid var(--gold);border-radius:12px;padding:18px 8px;}
#post13 .vb-et-box b{display:block;font-family:'Noto Sans KR',sans-serif;font-size:.92rem;color:var(--navy);}
#post13 .vb-et-box span{display:block;font-family:'Noto Sans KR',sans-serif;font-size:.78rem;color:var(--muted);line-height:1.6;margin-top:8px;}
#post13 .f-embed{position:relative;width:100%;border-radius:12px;overflow:hidden;border:1px solid var(--line);margin:22px 0;background:#fff;}
#post13 .f-embed iframe{width:100%;height:700px;border:0;display:block;}
#post13 hr{margin:34px 0;}
/* ===== post13 끝 ===== */
`;
if(h.indexOf('post13 랜딩 패리티')<0){
  h=h.replace('</style>', CSS+'</style>');
}
fs.writeFileSync(f,h);
console.log('splice 완료');
