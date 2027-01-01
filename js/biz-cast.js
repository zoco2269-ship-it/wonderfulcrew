// 3D 캐릭터 연기 엔진 (WebGL, 외부 라이브러리 없음): 입모양·눈깜빡임·고개를 그림 위에서 따로 움직인다
(function () {
  var B = '/images/biz3d/', cache = {};
  // 얼굴 좌표: 800px 확대 격자 기준 [x,y] → 그림 px 로 변환 (ox,oy + v/4)
  var FACE = [
    { o: [320, 160], open: 1,
      e: [[[185, 268], [225, 232], [270, 210], [310, 198], [345, 205], [356, 250]], [[185, 268], [215, 282], [260, 290], [310, 293], [345, 282], [356, 252]],
        [[480, 208], [500, 165], [530, 140], [558, 132], [576, 160]], [[480, 210], [500, 224], [530, 239], [552, 238], [576, 200]]],
      m: [[[328, 638], [360, 592], [395, 562], [450, 550], [500, 541], [536, 530], [552, 540]], [[328, 640], [360, 656], [420, 660], [480, 656], [520, 640], [544, 592], [552, 545]]] },
    { o: [320, 160], open: 0,
      e: [[[175, 250], [210, 215], [260, 185], [300, 177], [335, 190], [350, 235]], [[175, 250], [210, 262], [260, 270], [300, 273], [335, 263], [350, 237]],
        [[480, 215], [500, 165], [530, 140], [555, 132], [578, 160]], [[480, 217], [500, 232], [530, 239], [560, 229], [578, 190]]],
      m: [[[265, 487], [310, 507], [360, 520], [410, 525], [470, 525], [520, 512], [555, 490]]] },
    { o: [270, 170], open: 0,
      e: [[[505, 312], [525, 268], [560, 225], [600, 222], [650, 240], [700, 280], [755, 305]], [[505, 314], [530, 337], [560, 347], [620, 358], [660, 351], [700, 326], [755, 307]],
        [[228, 170], [242, 128], [270, 115], [300, 140], [325, 200], [338, 270]], [[228, 185], [245, 242], [275, 257], [310, 267], [338, 276]]],
      m: [[[262, 555], [300, 590], [340, 612], [390, 620], [440, 622], [492, 618]]] },
    { o: [270, 170], open: 1,
      e: [[[495, 325], [520, 270], [555, 232], [600, 235], [650, 255], [700, 290], [750, 312]], [[495, 327], [525, 347], [560, 366], [610, 371], [650, 366], [700, 337], [750, 316]],
        [[214, 180], [235, 145], [265, 138], [295, 165], [315, 220], [325, 285]], [[214, 187], [235, 232], [265, 259], [300, 276], [325, 287]]],
      m: [[[262, 570], [290, 585], [330, 600], [380, 612], [430, 620], [480, 622], [518, 615]], [[262, 572], [275, 602], [300, 627], [340, 647], [400, 657], [440, 653], [480, 636], [518, 617]]] },
    // 면접관 듣기/말하기
    { o: [340, 130], open: 0,
      e: [[[80, 300], [110, 260], [150, 235], [200, 225], [240, 238], [270, 300]], [[80, 302], [110, 322], [160, 333], [210, 332], [245, 321], [270, 302]],
        [[437, 275], [450, 225], [470, 190], [500, 170], [530, 172], [555, 205]], [[437, 277], [470, 279], [500, 275], [530, 256], [555, 210]]],
      m: [[[258, 568], [300, 575], [350, 577], [410, 572], [460, 555], [505, 522]]] },
    { o: [340, 130], open: 1,
      e: [[[85, 300], [110, 262], [150, 236], [200, 226], [240, 238], [268, 305]], [[85, 302], [110, 326], [160, 337], [205, 336], [245, 323], [268, 308]],
        [[435, 275], [450, 225], [470, 192], [500, 172], [530, 175], [553, 205]], [[435, 278], [470, 282], [500, 276], [530, 256], [553, 210]]],
      m: [[[250, 573], [290, 570], [340, 566], [390, 561], [430, 553], [465, 544], [500, 530]], [[250, 575], [280, 598], [320, 619], [370, 629], [420, 626], [455, 606], [475, 572], [500, 532]]] },
    // 지원자 긴장/자신감
    { o: [240, 190], open: 0,
      e: [[[450, 190], [470, 158], [510, 140], [550, 145], [600, 165], [645, 200]], [[450, 205], [475, 239], [520, 251], [570, 246], [610, 231], [645, 202]],
        [[130, 160], [150, 125], [180, 115], [215, 125], [245, 155], [268, 200]], [[130, 168], [150, 206], [185, 228], [230, 231], [255, 223], [268, 203]]],
      m: [[[208, 538], [250, 533], [300, 533], [350, 540], [400, 553], [440, 560]]] },
    { o: [240, 190], open: 1,
      e: [[[463, 215], [480, 175], [520, 155], [570, 155], [620, 178], [665, 215]], [[463, 220], [485, 251], [530, 267], [580, 265], [620, 249], [665, 217]],
        [[138, 160], [160, 125], [195, 117], [225, 125], [255, 160], [277, 205]], [[138, 168], [160, 209], [195, 232], [240, 235], [262, 227], [277, 207]]],
      m: [[[205, 510], [240, 515], [290, 521], [340, 525], [400, 526], [460, 524], [508, 525]], [[205, 512], [235, 550], [265, 592], [310, 604], [360, 603], [410, 591], [460, 566], [508, 527]]] },
    // 항공사 면접관(정면) 듣기/말하기
    { o: [285, 140], open: 0,
      e: [[[120, 210], [144, 196], [168, 182], [200, 174], [232, 174], [264, 184], [296, 212], [326, 262]],
        [[120, 228], [152, 240], [184, 264], [232, 276], [280, 270], [326, 264]],
        [[502, 256], [528, 216], [560, 182], [596, 166], [640, 168], [676, 188], [696, 200]],
        [[502, 258], [536, 258], [584, 262], [632, 250], [672, 224], [696, 210]]],
      m: [[[254, 512], [288, 534], [336, 550], [400, 558], [456, 554], [512, 542], [552, 524], [588, 504]]] },
    { o: [285, 140], open: 1,
      e: [[[132, 172], [160, 152], [192, 138], [232, 136], [272, 152], [308, 196], [328, 244]],
        [[132, 180], [160, 200], [192, 232], [240, 244], [288, 244], [328, 246]],
        [[506, 264], [536, 224], [568, 196], [600, 186], [640, 190], [680, 216], [708, 236]],
        [[506, 266], [536, 276], [592, 286], [640, 280], [676, 260], [708, 244]]],
      m: [[[220, 496], [264, 513], [320, 525], [384, 534], [448, 540], [504, 546], [540, 538]], [[220, 498], [248, 544], [280, 576], [320, 600], [376, 616], [424, 612], [464, 596], [504, 568], [540, 539]]] },
    // 여성 고객 화남/만족
    { o: [365, 150], open: 1, l: 3.5,
      e: [[[108, 236], [140, 212], [180, 184], [220, 172], [260, 170], [295, 185], [320, 235]], [[108, 238], [140, 262], [180, 277], [230, 280], [280, 274], [320, 245]],
        [[475, 238], [485, 195], [505, 160], [535, 138], [565, 138], [590, 165]], [[475, 240], [505, 242], [545, 240], [570, 225], [590, 190]]],
      m: [[[312, 570], [345, 548], [370, 543], [400, 528], [440, 526], [489, 518]], [[312, 574], [340, 583], [400, 586], [440, 582], [470, 570], [489, 522]]] },
    { o: [365, 150], open: 0, l: 3.5,
      e: [[[115, 240], [145, 212], [190, 182], [240, 172], [280, 180], [305, 200], [320, 255]], [[115, 242], [150, 262], [200, 280], [250, 285], [290, 277], [320, 257]],
        [[470, 250], [485, 205], [505, 170], [535, 145], [565, 145], [590, 170]], [[470, 252], [500, 250], [540, 250], [565, 235], [590, 195]]],
      m: [[[262, 516], [300, 530], [350, 543], [400, 547], [440, 544], [480, 530], [498, 516]]] },
    // 여성 지원자 긴장/자신감
    { o: [250, 200], open: 0, l: 4.5,
      e: [[[440, 265], [455, 200], [485, 158], [525, 143], [580, 148], [640, 180], [715, 225]], [[440, 275], [480, 294], [520, 302], [580, 300], [630, 283], [680, 245], [715, 227]],
        [[65, 175], [85, 145], [115, 130], [145, 132], [180, 150], [210, 190], [230, 270]], [[65, 200], [85, 245], [120, 274], [150, 281], [190, 277], [230, 272]]],
      m: [[[203, 602], [240, 600], [290, 606], [330, 605], [380, 613], [435, 623]]] },
    { o: [250, 200], open: 1, l: 4.5,
      e: [[[440, 268], [455, 205], [485, 165], [525, 145], [580, 150], [640, 180], [715, 225]], [[440, 278], [480, 296], [520, 303], [580, 300], [630, 285], [680, 247], [715, 227]],
        [[65, 180], [85, 148], [115, 130], [145, 135], [180, 155], [210, 195], [230, 272]], [[65, 205], [90, 250], [120, 272], [150, 281], [190, 277], [230, 274]]],
      m: [[[192, 572], [230, 582], [270, 587], [320, 590], [370, 590], [420, 587], [478, 580]], [[192, 574], [215, 610], [245, 645], [280, 662], [320, 667], [370, 655], [430, 625], [478, 583]]] },
    // 남자 면접관(정면)
    { o: [285, 140], open: 0, l: 3,
      e: [[[130, 272], [150, 245], [175, 225], [205, 215], [235, 215], [265, 228], [290, 258], [312, 298]], [[130, 274], [150, 288], [180, 308], [225, 316], [270, 312], [312, 300]],
        [[487, 296], [505, 258], [530, 230], [560, 216], [595, 216], [630, 230], [650, 250], [665, 272]], [[487, 298], [530, 312], [570, 316], [615, 308], [645, 290], [665, 274]]],
      m: [[[228, 576], [265, 596], [310, 610], [360, 617], [400, 619], [440, 617], [490, 608], [535, 592], [566, 574]]] }
  ];
  var CAST = {
    biz: { c: { p: [0, 1], sz: [768, 864], piv: [285, 405], t: ['customer-upset', 'customer-happy'] }, s: { one: 1, p: [2, 3], sz: [848, 864], piv: [395, 405], t: ['staff-listen', 'staff-speak'] }, cw: { p: [10, 11], sz: [768, 864], piv: [400, 395], t: ['customer-w-upset', 'customer-w-happy'] } },
    job: { c: { one: 1, still: 1, p: [8, 9], sz: [768, 864], piv: [385, 365], t: ['recruiter-listen', 'recruiter-speak'] }, s: { p: [7, 7], sz: [768, 864], piv: [370, 425], t: ['applicant-confident', 'applicant-confident'] }, sw: { p: [13, 13], sz: [768, 864], piv: [385, 400], t: ['applicant-w-confident', 'applicant-w-confident'] } },
    duo: { c: { one: 1, still: 1, p: [14, 9], sz: [768, 864], piv: [385, 385], t: ['recruiter-m', 'recruiter-speak'] }, cw: { p: [8, 9], sz: [768, 864], piv: [385, 365], t: ['recruiter-listen', 'recruiter-speak'] }, s: { one: 1, still: 1, p: [8, 9], sz: [768, 864], piv: [385, 365], t: ['recruiter-listen', 'recruiter-speak'] } },
    peer: { c: { still: 1, p: [13, 13], sz: [768, 864], piv: [385, 400], t: ['applicant-w-confident', 'applicant-w-confident'] }, s: { p: [13, 13], sz: [768, 864], piv: [385, 400], t: ['applicant-w-confident', 'applicant-w-confident'] } },
    group: { c: { still: 1, p: [13, 13], sz: [768, 864], piv: [385, 400], t: ['applicant-w-confident', 'applicant-w-confident'] }, s: { still: 1, p: [7, 7], sz: [768, 864], piv: [370, 425], t: ['applicant-mint', 'applicant-mint'] }, d: { still: 1, p: [11, 11], sz: [768, 864], piv: [400, 395], t: ['applicant-d', 'applicant-d'] } },
    // 롤플레이 손님: 불만 표정 / 풀린 표정
    guest: { c: { still: 1, p: [0, 1], sz: [768, 864], piv: [285, 405], t: ['customer-upset', 'customer-happy'] }, cw: { p: [10, 11], sz: [768, 864], piv: [400, 395], t: ['customer-w-upset', 'customer-w-happy'] }, s: { p: [0, 1], sz: [768, 864], piv: [285, 405], t: ['customer-upset', 'customer-happy'] } },
    crew: { c: { one: 1, still: 1, p: [8, 9], sz: [768, 864], piv: [385, 365], t: ['recruiter-listen', 'recruiter-speak'] }, s: { p: [8, 9], sz: [768, 864], piv: [385, 365], t: ['recruiter-listen', 'recruiter-speak'] } }
  };
  function at(p, x) { for (var i = 1; i < p.length; i++) if (x <= p[i][0]) { var a = p[i - 1], b = p[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return p[p.length - 1][1]; }
  // 자세마다 숫자 60개(vec4 15개)로 정리해 필요한 얼굴만 그래픽 장치에 넘긴다 (장치 준비 시간을 줄임)
  function eight(p, o) { var x0 = p[0][0], x1 = p[p.length - 1][0], v = []; for (var i = 0; i < 8; i++) v.push(o[1] + at(p, x0 + (x1 - x0) * i / 7) / 4); return v; }
  function xs(p, o) { return [o[0] + p[0][0] / 4, o[0] + p[p.length - 1][0] / 4]; }
  var LASH = [1.5, 1.5, 4.5, 4.5, 4, 4, 2, 2, 4.5, 4.5];
  var poses = FACE.map(function (f, i) {
    var e = f.e, m = f.m, o = f.o;
    return new Float32Array([f.l || LASH[i], f.open, 0, 0].concat(xs(e[0], o), xs(e[2], o), eight(e[0], o), eight(e[1], o), eight(e[2], o), eight(e[3], o), xs(m[0], o), [0, 0], eight(m[0], o), eight(m[1] || m[0], o)));
  });
  var VS = 'attribute vec2 p;uniform vec4 box;varying vec2 v;void main(){v=vec2(p.x,1.-p.y);gl_Position=vec4(box.xy+p*box.zw,0.,1.);}';
  var FS = 'precision highp float;varying vec2 v;uniform sampler2D a,b;uniform float mode,one,pk,mixv,blink,open,ang,nod,lean,breath,alpha;uniform vec2 sz,piv,gz;uniform vec4 ex;uniform vec4 fa[15],fb[15];vec3 ink;float cov,lid,lsh,lash;vec2 lp;vec3 gap;' +
    'float crv(float s,vec4 a,vec4 b){s*=7.;float r=mix(a.x,a.y,clamp(s,0.,1.));r=mix(r,a.z,clamp(s-1.,0.,1.));r=mix(r,a.w,clamp(s-2.,0.,1.));r=mix(r,b.x,clamp(s-3.,0.,1.));r=mix(r,b.y,clamp(s-4.,0.,1.));r=mix(r,b.z,clamp(s-5.,0.,1.));return mix(r,b.w,clamp(s-6.,0.,1.));}' +
    // 눈: 눈두덩 피부색으로 눈꺼풀을 새로 그려 내리고, 끝에 속눈썹 선을 부드럽게 얹는다
    'void eye(float l,vec2 p,float x0,float x1,vec4 t,vec4 u,vec4 c,vec4 d){float s=(p.x-x0)/(x1-x0);if(s<=0.||s>=1.||blink<.01)return;float T=crv(s,t,u),B=crv(s,c,d),w=pow(4.*s*(1.-s),.55),q=(B-T+1.6)*blink,y=p.y-T,h=l+3.5;if(y<-h-3.||y>q+2.)return;' +
    'float e=smoothstep(0.,.1,s)*smoothstep(1.,.9,s);lid=smoothstep(-h-3.,-h+3.,y)*(1.-smoothstep(q-.9,q+.5,y))*e*smoothstep(0.,.3,blink);lp=vec2(p.x,B+11.+4.*clamp((q-y)/(q+h),0.,1.));lsh=.95-.07*smoothstep(q-9.,q,y)-.09*exp(-pow((y+h*.4)/1.6,2.));' +
    'float k=1.+1.1*w;lash=(1.-smoothstep(k*.45,k*.45+1.1,abs(y-q+k*.4)))*smoothstep(0.,.04,s)*smoothstep(1.,.96,s)*smoothstep(.05,.35,blink)*.88;}' +
    // 벌린 입 그림: 아랫입술과 턱이 올라와 다문다
    'void shut(inout vec2 p,float x0,float x1,vec4 t,vec4 u,vec4 c,vec4 d){float s=(p.x-x0)/(x1-x0);if(s<0.||s>1.)return;float T=crv(s,t,u),m=max(0.,crv(s,c,d)-T),q=m*open,y=p.y-T,R=30.;if(y>q&&y<m+R)p.y=T+m+(y-q)*R/(m+R-q);float e=1.-smoothstep(0.,1.3,abs(y-q));cov=e*.62*smoothstep(0.,3.,m)*(1.-open);ink=vec3(.3,.1,.08);}' +
    // 다문 입 그림: 입술선 사이를 벌린다
    'void part(inout vec2 p,float x0,float x1,vec4 t,vec4 u){float s=(p.x-x0)/(x1-x0);if(s<0.||s>1.)return;float T=crv(s,t,u),q=open*13.*pow(max(0.,4.*s*(1.-s)),.7),y=p.y-T,R=32.;if(y>0.&&y<R){if(y<q){cov=smoothstep(0.,1.,y)*smoothstep(0.,1.,q-y);ink=mix(vec3(.9,.87,.84),vec3(.3,.08,.08),smoothstep(-.5,.5,y-min(3.2,q*.32)));ink=mix(ink,vec3(.78,.36,.34),smoothstep(7.5,9.5,y));}p.y=T+max(0.,y-q)*R/(R-q);}}' +
    // 그림 하나로 말하기: 아랫입술은 모양 그대로 내려가고 턱은 조금만 따라간다. 입 모양은 오므렸다 편다
    'void talk(inout vec2 p,float x0,float x1,vec4 t,vec4 u){float c0=(x0+x1)*.5,hw=(x1-x0)*.5,Y=crv(.5,t,u);vec2 d=vec2((p.x-c0)/(hw*1.9),(p.y-Y)/46.);float g=max(0.,1.-dot(d,d));p.x=c0+(p.x-c0)*(1.+pk*g*g);' +
    'float s=(p.x-x0)/(x1-x0);if(s<0.||s>1.)return;float T=crv(s,t,u),q=open*17.*pow(4.*s*(1.-s),one>1.5?1.15:.75),y=p.y-T;if(y<=0.||y>95.)return;if(y<q){gap=vec3(s,y,smoothstep(0.,1.2,y)*smoothstep(0.,1.4,q-y));p.y=T+(y<q*.5?0.:.6);return;}' +
    'float a1=20.+q,a2=57.+q*.4;p.y=T+(y<a1?y-q:y<a2?20.+(y-a1)*37./(a2-a1):57.+(y-a2)*38./(95.-a2));}' +
    // 얼굴 전체의 표정: 고개를 돌리면 가운데(코·눈)가 가장자리보다 더 움직이고, 눈썹·볼·눈동자가 말을 따라간다
    'float dome(vec2 p,vec2 c,vec2 r){vec2 d=(p-c)/r;float q=max(0.,1.-dot(d,d));return q*q;}' +
    'void gaze(inout vec2 p,float x0,float x1,vec4 t,vec4 u,vec4 c,vec4 d){float s=(p.x-x0)/(x1-x0);if(s<=0.||s>=1.)return;float T=crv(s,t,u),B=crv(s,c,d),h=(p.y-T)/max(1.,B-T);if(h<=0.||h>=1.)return;float w=sin(s*3.1416)*pow(4.*h*(1.-h),.4);p-=gz*w;}' +
    'void life(inout vec2 p,vec4 F[15]){float l=(F[1].x+F[1].y)*.5,r=(F[1].z+F[1].w)*.5,yl=F[3].x,yr=F[7].x;vec2 m=vec2((l+r)*.5,(yl+yr)*.5);float D=max(70.,r-l);p-=ex.xy*dome(p,m+vec2(0.,12.),vec2(1.3,1.55)*D);' +
    'vec2 b=vec2(.5,.42)*D;p.y+=ex.z*(dome(p,vec2(l,yl-22.),b)+dome(p,vec2(r,yr-22.),b));vec2 k=vec2(.44,.42)*D;p.y+=ex.w*(dome(p,vec2(l-.06*D,yl+.66*D),k)+dome(p,vec2(r+.06*D,yr+.66*D),k));' +
    'gaze(p,F[1].x,F[1].y,F[2],F[3],F[4],F[5]);gaze(p,F[1].z,F[1].w,F[6],F[7],F[8],F[9]);}' +
    'vec4 look(sampler2D x,vec4 F[15],vec2 p){cov=lid=lash=0.;lsh=1.;lp=vec2(0.);ink=vec3(0.);life(p,F);eye(F[0].x,p,F[1].x,F[1].y,F[2],F[3],F[4],F[5]);eye(F[0].x,p,F[1].z,F[1].w,F[6],F[7],F[8],F[9]);if(F[0].y>.5)shut(p,F[10].x,F[10].y,F[11],F[12],F[13],F[14]);else if(one>.5)talk(p,F[10].x,F[10].y,F[11],F[12]);else part(p,F[10].x,F[10].y,F[11],F[12]);if(p.x<0.||p.y<0.||p.x>sz.x||p.y>sz.y)return vec4(0.);vec4 c=texture2D(x,p/sz);if(lid>0.){vec3 k=(texture2D(x,lp/sz).rgb*2.+texture2D(x,(lp+vec2(4.,0.))/sz).rgb+texture2D(x,(lp-vec2(4.,0.))/sz).rgb)*.25;c.rgb=mix(c.rgb,k*lsh,lid);}c.rgb=mix(c.rgb,vec3(.2,.11,.09),lash);return vec4(mix(c.rgb,ink*c.a,cov),c.a);}' +
    'vec2 rot(vec2 p,vec2 o,float r){p-=o;float c=cos(r),s=sin(r);return o+vec2(c*p.x+s*p.y,c*p.y-s*p.x);}' +
    'void main(){if(mode<.5){gl_FragColor=vec4(mix(texture2D(a,v).rgb,texture2D(b,v).rgb,mixv),1.);return;}' +
    'vec2 p=rot(v*sz,vec2(piv.x,sz.y),lean);p.y-=breath*(1.-p.y/sz.y);float w=1.-smoothstep(piv.y-75.,piv.y+55.,p.y);p=rot(p,piv,ang*w);p.y-=nod*w;' +
    'gap=vec3(0.);vec4 c=look(a,fa,p);if(one>.5){if(gap.z>0.){float s=.5+(gap.x-.5)*.86,T=crv(s,fb[11],fb[12]),m=crv(s,fb[13],fb[14])-T;vec3 i=texture2D(b,vec2(mix(fb[10].x,fb[10].y,s),T+1.5+min(gap.y,max(0.,m-3.5)))/sz).rgb;c.rgb=mix(c.rgb,i*(.72+.28*smoothstep(0.,5.,gap.y)),gap.z);}}else if(mixv>.004)c=mix(c,look(b,fb,p),mixv);gl_FragColor=c*alpha;}';

  function img(n) { return cache[n] || (cache[n] = new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = B + n + '.webp' + (/^(bg-|cafe|recruiter)/.test(n) ? '?v=6' : ''); })); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // 배우 한 명. pose 0/1 = 고객(화남/만족) 또는 직원(듣기/말하기)
  function Actor(who) {
    this.p = who.p; this.sz = who.sz; this.piv = who.piv; this.t = who.t; this.one = !!who.one; this.still = !!who.still; this.pk = this.pw = this.pt = 0;
    this.f = [0, 0, 0, 0, 0, 0]; this.ft = [0, 0, 0, 0, 0, 0]; this.fv = [0, 0, 0, 0, 0, 0]; this.ov = 0; this.was = false; this.br = this.gt = this.loud = 0;
    this.pose = 0; this.mix = 0; this.open = 0; this.level = null; this.left = 0; this.syl = 0; this.want = 0; this.next = rnd(1.5, 3); this.bl = -1;
    this.a = this.at = this.av = this.n = this.nt = this.nv = this.l = 0; this.beat = 0; this.show = this.showT = 1;
  }
  Actor.prototype.say = function (sec) { this.left = sec; this.syl = 0; this.beat = 0; };
  Actor.prototype.set = function (p) { if (p !== this.pose) { this.pose = p; if (!this.one) this.bl = 0; } };
  Actor.prototype.step = function (dt, t) {
    var talk = this.level || this.left > 0;
    if (this.one) this.mix = 0; else if (this.bl < 0 || this.bl > .07) this.mix = this.pose;
    this.show += Math.sign(this.showT - this.show) * Math.min(Math.abs(this.showT - this.show), dt / .45);
    if (this.level) this.want = this.level();
    else if (this.left > 0) { this.left -= dt; this.syl -= dt; if (this.syl <= 0) { this.syl = rnd(.09, .17); this.want = this.want > .45 ? rnd(.05, .3) : Math.random() < .1 ? 0 : rnd(.55, 1); if (this.left <= .12) this.want = 0; } }
    else this.want = 0;
    // 정면 면접관: 모든 움직임을 용수철처럼 이어서, 갑자기 밀리거나 떨리지 않게 한다
    if (this.still) { this.ov += ((this.want - this.open) * 530 - this.ov * 46) * Math.min(dt, .02); this.open = Math.max(0, Math.min(1, this.open + this.ov * Math.min(dt, .02))); }
    else this.open += (this.want - this.open) * Math.min(1, dt * (this.one ? this.want > this.open ? 17 : 12 : 20));
    if ((this.pt -= dt) <= 0) { this.pt = rnd(.16, .34); this.pw = talk && this.one ? this.still ? rnd(0, .09) : rnd(-.03, .2) : 0; } if (!talk) this.pw = 0; this.pk += (this.pw - this.pk) * Math.min(1, dt * (this.still ? 6 : 10));
    // 말을 시작할 때 반갑게 고개를 숙였다 들고 눈을 한 번 깜빡인다
    if (this.still && talk && !this.was) { this.nt = 9; this.at = 0; this.beat = .55; this.next = .5; this.ft[2] = 5; this.br = .7; } this.was = !!talk;
    // 고개: 말할 때는 강조하듯, 들을 때는 천천히. 스프링으로 부드럽게
    this.beat -= dt;
    if (this.beat <= 0) { this.beat = talk ? rnd(.55, 1.1) : rnd(1.8, 3.4); this.at = talk ? rnd(-.032, .032) : rnd(-.012, .012); this.nt = talk ? rnd(-1, 5) : Math.random() < .4 ? 5 : 0; if (this.still) { this.at *= talk ? .5 : .4; this.nt *= talk ? .9 : .5; if (talk) this.beat += .25; }
      // 고개를 좌우·위아래로 아주 조금 돌린다. 말할 때는 더 자주
      var g = this.still ? .12 : .6; this.ft[0] = g * (talk ? rnd(-5, 5) : rnd(-2, 2)); this.ft[1] = g * (talk ? rnd(-3, 2.5) : rnd(-1, 1.5)); }
    var k = this.still ? talk ? 26 : 12 : talk ? 38 : 16, c = 2 * Math.sqrt(k);
    this.av += ((this.at - this.a) * k - this.av * c) * dt; this.a += this.av * dt;
    this.nv += ((this.nt - this.n) * k - this.nv * c) * dt; this.n += this.nv * dt;
    this.l += ((talk ? this.still ? 0 : .011 : 0) - this.l) * Math.min(1, dt * 2.5);
    // 힘주어 말하는 순간 눈썹이 올라가고, 웃는 볼은 입을 따라 움직인다. 눈동자는 가끔 살짝 움직였다 돌아온다
    this.loud += (this.open - this.loud) * Math.min(1, dt * 3);
    if ((this.br -= dt) <= 0) { this.br = talk ? rnd(.35, .9) : rnd(1.6, 3.2); this.ft[2] = talk ? (Math.random() < .55 ? this.still ? rnd(4, 7) : rnd(2.4, 5) : this.still ? rnd(.5, 1.5) : rnd(-.6, .6)) : (Math.random() < .3 ? 2.5 : 0); }
    this.ft[3] = talk ? this.still ? 3.4 + this.loud * 4.6 : 1.8 + this.loud * 4.6 : 2 + Math.sin(t * .7) * .8;
    if ((this.gt -= dt) <= 0) { var away = Math.random() < .35; this.gt = away ? rnd(.3, .6) : rnd(.9, 2.2); this.ft[4] = away ? rnd(-2.6, 2.6) : 0; this.ft[5] = away ? rnd(-1, .8) : 0; if (this.still) { this.ft[4] *= .5; this.ft[5] *= .5; } }
    for (var i = 0; i < 6; i++) if (this.still) { var q = [6, 6, 13, 9, 20, 20][i], h = Math.min(dt, .03); this.fv[i] += ((this.ft[i] - this.f[i]) * q * q - this.fv[i] * 2 * q) * h; this.f[i] += this.fv[i] * h; } else this.f[i] += (this.ft[i] - this.f[i]) * Math.min(1, dt * [4, 4, 8, 6, 26, 26][i]);
    if (this.bl >= 0) { this.bl += dt; if (this.bl > .2) { this.bl = -1; this.next = Math.random() < .15 ? .12 : rnd(1.6, 4.2); } } else if ((this.next -= dt) <= 0) this.bl = 0;
    this.blink = this.bl < 0 ? 0 : Math.sin(Math.min(1, this.bl / .2) * Math.PI); this.blink = Math.min(1, this.blink * 1.35);
    this.breath = Math.sin(t * 1.5 + this.sz[0]) * (this.still ? 1.3 : 1.6);
  };

  var fr = 0; function fresh() { if (fr) return; fr = 1; var s = document.body.style; s.opacity = '.999'; requestAnimationFrame(function () { requestAnimationFrame(function () { s.opacity = ''; fr = 0; }); }); }

  // opt: bg 배경 이름, layout(W,H) → {bg:[x비율,y비율], c:[중심x비율,높이px], s:[...]}, tick(dt,t)
  window.BizCast = function (cv, opt) {
    var gl = cv.getContext('webgl', { antialias: true }), self = this;
    var who = CAST[opt.cast || 'biz']; this.c = new Actor(opt.w && who.cw ? Object.assign({}, who.c, who.cw) : who.c); this.s = new Actor(opt.w && who.sw || who.s); if (who.d) this.d = new Actor(who.d); this.playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!gl) { this.ready = Promise.reject(Error('webgl')); return; }
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var linked = false, par = gl.getExtension('KHR_parallel_shader_compile');
    var P, U = {}, T = {}, W, H, clock = 0, last = 0, seen = true, raf = 0, bg = [null, null], bm = 0;
    function init() {
      P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    }
    // 그래픽 준비가 끝날 때까지 화면을 멈추지 않고 기다린다
    function done() { return new Promise(function (ok) { var n = 0; (function look() { if (!par || gl.isContextLost() || n++ > 400 || gl.getProgramParameter(P, par.COMPLETION_STATUS_KHR)) ok(); else setTimeout(look, 25); })(); }).then(finish); }
    function finish() {
      if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw Error('link'); gl.useProgram(P);
      'box a b mode fa fb mixv blink open ang nod lean breath alpha sz piv one pk ex gz'.split(' ').forEach(function (n) { U[n] = gl.getUniformLocation(P, n); });
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      var l = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(U.a, 0); gl.uniform1i(U.b, 1); linked = true;
    }
    function tex(n) {
      return T[n] ? Promise.resolve(T[n]) : img(n).then(function (im) {
        var x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k[0], k[1]); });
        return T[n] = x;
      });
    }
    function size() { var r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = Math.max(1, Math.round(W * d)); cv.height = Math.max(1, Math.round(H * d)); gl.viewport(0, 0, cv.width, cv.height); }
    function box(x, y, w, h) { gl.uniform4f(U.box, x / W * 2 - 1, 1 - (y + h) / H * 2, w / W * 2, h / H * 2); }
    function quad(a, b) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    function actor(o, pos, tx) {
      if (!pos || o.show < .01) return; var h = pos[1], w = h * o.sz[0] / 864, e = 1 - Math.pow(1 - o.show, 3);
      box(W * pos[0] - w * o.piv[0] / o.sz[0] + (1 - e) * W * .12, pos[2] === undefined ? H - h + 8 : pos[2], w, h);
      gl.uniform1f(U.mode, 1); gl.uniform4fv(U.fa, poses[o.p[0]]); gl.uniform4fv(U.fb, poses[o.p[1]]); gl.uniform1f(U.mixv, o.mix); gl.uniform1f(U.one, o.one ? o.still ? 2 : 1 : 0); gl.uniform1f(U.pk, o.pk); gl.uniform4f(U.ex, o.f[0], o.f[1], o.f[2], o.f[3]); gl.uniform2f(U.gz, o.f[4], o.f[5]); gl.uniform1f(U.blink, o.blink || 0); gl.uniform1f(U.open, o.open); gl.uniform1f(U.ang, o.a); gl.uniform1f(U.nod, o.n);
      gl.uniform1f(U.lean, o === self.c ? o.l : -o.l); gl.uniform1f(U.breath, o.breath || 0); gl.uniform1f(U.alpha, e); gl.uniform2f(U.sz, o.sz[0], o.sz[1]); gl.uniform2f(U.piv, o.piv[0], o.piv[1]); quad(tx[0], tx[1]);
    }
    function draw() {
      if (!linked || !bg[1] || !W) return; var L = opt.layout(W, H), k = Math.max(W / 1536, H / 864), w = 1536 * k, h = 864 * k;
      gl.uniform1f(U.mode, 0); gl.uniform1f(U.mixv, bm); box((W - w) * L.bg[0], (H - h) * L.bg[1], w, h); quad(bg[0] || bg[1], bg[1]);
      (self.d ? [['s', self.s], ['c', self.c], ['d', self.d]] : [['c', self.c], ['s', self.s]]).forEach(function (x) { actor(x[1], L[x[0]], [T[x[1].t[0]], T[x[1].t[1]]]); });
    }
    function tick(now) {
      raf = 0; if (soft && now - last < 60) return go(); var dt = Math.max(0, Math.min(.05, (now - last) / 1000 || 0)); last = now; clock += dt; bm = Math.min(1, bm + dt / .4);
      if (opt.tick) opt.tick(dt, clock); self.c.step(dt, clock); self.s.step(dt, clock); if (self.d) self.d.step(dt, clock); draw(); copy(); go();
    }
    // 스크롤로 일부가 가려졌을 때는 같은 장면을 일반 그림판에 옮겨 보여 준다 (일부 PC에서 새로 드러난 아래쪽이 비거나 지난 조각이 남는 것을 막음)
    var soft = false, pad = null, px = null;
    function copy() { if (!soft) return; var w = cv.width, h = cv.height, k = Math.min(1, W * 1.5 / w); w = Math.round(w * k); h = Math.round(h * k); if (pad.width !== w || pad.height !== h) { pad.width = w; pad.height = h; } px.drawImage(cv, 0, 0, w, h); }
    function plain(on) {
      if (on === soft) return; if (on && !pad) { pad = document.createElement('canvas'); px = pad.getContext('2d', { willReadFrequently: true }); pad.setAttribute('aria-hidden', 'true'); cv.after(pad); }
      soft = on; if (on) { var c = pad.style, z = getComputedStyle(cv).zIndex; c.cssText = 'position:absolute!important;pointer-events:none;margin:0;display:block!important;left:' + cv.offsetLeft + 'px;top:' + cv.offsetTop + 'px;width:' + cv.offsetWidth + 'px;height:' + cv.offsetHeight + 'px;z-index:' + z; draw(); copy(); cv.style.visibility = 'hidden'; } else { draw(); cv.style.visibility = ''; pad.style.setProperty('display', 'none', 'important'); }
    }
    function go() { if (!raf && self.playing && seen && !document.hidden) raf = requestAnimationFrame(tick); }
    // 같은 역할의 남녀를 바꾼다 (그림을 다 받은 뒤 바꿔서 빈 화면이 나오지 않게)
    this.who = function (woman) {
      var k = who.cw ? 'c' : 's', x = woman && who[k + 'w'] || who[k], o = self[k]; self.asked = x; if (o.t === x.t) return Promise.resolve();
      return Promise.all(x.t.map(tex)).then(function () { if (self.asked !== x) return; o.p = x.p; o.sz = x.sz; o.piv = x.piv; o.t = x.t; if (!self.playing) self.draw(); });
    };
    this.solid = function () { if (!soft) return; soft = false; cv.style.visibility = ''; if (pad) { pad.remove(); pad = null; } }; // 캔버스를 다른 칸으로 옮기기 전에 임시 그림판을 걷는다
    this.go = function () { last = performance.now(); go(); };
    this.draw = function () { bm = 1; [self.c, self.s].concat(self.d || []).forEach(function (o) { o.mix = o.one ? 0 : o.pose; o.show = o.showT; }); draw(); };
    this.bg = function (n) { return tex(n).then(function (x) { bg = [bg[1], x]; bm = bg[0] ? 0 : 1; if (!self.playing) self.draw(); }); };
    try { init(); } catch (e) { this.ready = Promise.reject(e); return; }
    this.ready = Promise.all([done()].concat(self.c.t.concat(self.s.t, self.d ? self.d.t : []).map(tex), this.bg(opt.bg))).then(function () {
      size(); self.draw(); new ResizeObserver(function () { size(); if (soft) { soft = false; plain(true); } draw(); copy(); }).observe(cv);
      new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (soft && seen) { draw(); copy(); } self.go(); }).observe(cv);
      document.addEventListener('visibilitychange', self.go); self.go();
      if (opt.scroll !== 'live') { var idle = 0, whole = function () { var r = cv.getBoundingClientRect(); return r.top > -2 && r.bottom < innerHeight + 2; }; addEventListener('scroll', function () { if (!seen && !soft) return; plain(true); clearTimeout(idle); idle = setTimeout(function () { if (whole()) plain(false); }, 220); }, { passive: true }); }
    });
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.playing = false; if (opt.lost) opt.lost(); });
  };
})();
