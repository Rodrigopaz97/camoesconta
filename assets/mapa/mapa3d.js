// Camões Conta: mapa interativo . Relevo real de Portugal em cartoon, câmara livre com
// entrada "Explorar", pontos pulsantes por lenda com voo da câmara, vista de cima ou inclinada,
// vida no mapa (navios, gaivotas, nuvens), Camões como guia, som opcional e acessibilidade
// (teclado, leitor de ecrã, movimento reduzido). Base: assets/viagem do site oficial (copiado, não alterado).
import * as THREE from '../viagem/three.module.min.js';

const D2R = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const EX = 0.0105, FOV = 34;
const REGNAMES = ['', 'Minho', 'Trás-os-Montes', 'Douro Litoral', 'Beira', 'Estremadura', 'Ribatejo', 'Alentejo', 'Algarve'];
const REGCOL = ['', '#f0c4b8', '#efe09a', '#c9e0c0', '#f2d3a0', '#cddbef', '#e2d0ec', '#f3e5b0', '#f0b9a6'];
const FOGPOS = { ep2: { lon: -7.55, lat: 39.95 } };
// afastar o medalhão do monumento quando a lenda fica no mesmo sítio (Sintra: Pena), em unidades do mapa
const PINOFF = { ep1: [-13, 4], ep3: [15, -2] };
const POSES = ['idle', 'walk', 'point', 'wave', 'spy', 'write', 'cheer', 'think'];

// Monumentos: lat/lon, largura no mundo, camada (1 = visível no mapa geral), texto PT/EN
const LM = [
  { id: 'pena', lat: 38.7876, lon: -9.3906, off: [0, 0], w: 26, t: 1, pt: ['Palácio da Pena', 'Palácio romântico do século XIX no alto da serra de Sintra, mandado construir por D. Fernando II.'], en: ['Pena Palace', 'A 19th-century Romantic palace on top of the Sintra hills, built for King Ferdinand II.'] },
  { id: 'belem', lat: 38.6916, lon: -9.2160, off: [-3, 1.5], w: 16, t: 1, pt: ['Torre de Belém', 'Torre manuelina do século XVI que guardava a entrada do Tejo. É Património Mundial da UNESCO.'], en: ['Belém Tower', 'A 16th-century Manueline tower that guarded the mouth of the Tagus. A UNESCO World Heritage site.'] },
  { id: 'saojorge', lat: 38.7139, lon: -9.1334, off: [0.4, -7], w: 14, t: 2, pt: ['Castelo de São Jorge', 'Fortaleza medieval numa colina de Lisboa, com vista sobre a cidade e o Tejo.'], en: ['São Jorge Castle', 'A medieval fortress on a Lisbon hilltop, with views over the city and the Tagus.'] },
  { id: 'clerigos', lat: 41.1458, lon: -8.6139, off: [0, 0], w: 9, t: 1, pt: ['Torre dos Clérigos', 'Torre barroca do Porto com cerca de 75 metros, desenhada por Nicolau Nasoni no século XVIII.'], en: ['Clérigos Tower', 'A Baroque bell tower in Porto, about 75 metres tall, designed by Nicolau Nasoni in the 18th century.'] },
  { id: 'galo', lat: 41.5388, lon: -8.6151, off: [-3, -2], w: 10, t: 1, pt: ['Galo de Barcelos', 'Símbolo de Portugal. Nasceu da lenda do galo assado que cantou para provar a inocência de um peregrino.'], en: ['Rooster of Barcelos', 'A symbol of Portugal, born from the legend of the roasted rooster that crowed to prove a pilgrim innocent.'] },
  { id: 'bomjesus', lat: 41.5547, lon: -8.3772, off: [3, 2], w: 13, t: 2, pt: ['Bom Jesus do Monte', 'Santuário de Braga famoso pela escadaria barroca em ziguezague, no cimo do monte.'], en: ['Bom Jesus do Monte', 'A sanctuary in Braga famous for its zigzag Baroque staircase at the top of the hill.'] },
  { id: 'guimaraes', lat: 41.4478, lon: -8.2900, off: [3, -3], w: 14, t: 2, pt: ['Castelo de Guimarães', 'Diz a tradição que aqui nasceu D. Afonso Henriques. Guimarães chama-se o berço de Portugal.'], en: ['Guimarães Castle', 'Tradition says Afonso Henriques, the first king, was born here. Guimarães is called the cradle of Portugal.'] },
  { id: 'braganca', lat: 41.8066, lon: -6.7600, off: [0, 2], w: 14, t: 2, pt: ['Castelo de Bragança', 'Castelo medieval com torre de menagem, no alto da cidade velha de Bragança.'], en: ['Bragança Castle', 'A medieval castle with a keep, at the top of the old town of Bragança.'] },
  { id: 'douro', lat: 41.17, lon: -7.70, off: [0, 2], w: 15, t: 2, pt: ['Barco rabelo do Douro', 'O rabelo descia o Douro carregado de pipas de vinho do Porto, entre socalcos de vinhas.'], en: ['Douro rabelo boat', 'The rabelo sailed down the Douro loaded with port wine barrels, between terraced vineyards.'] },
  { id: 'aveiro', lat: 40.6443, lon: -8.6455, off: [-3, 1], w: 12, t: 2, pt: ['Moliceiro de Aveiro', 'Barco típico da Ria de Aveiro, de proa curva pintada com cenas e rimas bem-humoradas.'], en: ['Aveiro moliceiro', 'A traditional boat of the Aveiro lagoon, with a curved prow painted with scenes and witty rhymes.'] },
  { id: 'coimbra', lat: 40.2075, lon: -8.4263, off: [2, -1], w: 14, t: 1, pt: ['Universidade de Coimbra', 'Uma das universidades mais antigas da Europa, fundada em 1290. A Torre é o seu postal.'], en: ['University of Coimbra', 'One of the oldest universities in Europe, founded in 1290. Its Tower is its postcard.'] },
  { id: 'batalha', lat: 39.6597, lon: -8.8256, off: [-2, 1], w: 14, t: 2, pt: ['Mosteiro da Batalha', 'Mosteiro gótico mandado erguer por D. João I depois da vitória em Aljubarrota, em 1385.'], en: ['Batalha Monastery', 'A Gothic monastery ordered by King John I after the victory at Aljubarrota in 1385.'] },
  { id: 'tomar', lat: 39.6039, lon: -8.4167, off: [3, 0], w: 14, t: 2, pt: ['Convento de Cristo', 'Antiga sede dos Templários em Portugal, com a Charola e a célebre janela manuelina.'], en: ['Convent of Christ', 'Former seat of the Templars in Portugal, with its Charola and famous Manueline window.'] },
  { id: 'almourol', lat: 39.4686, lon: -8.3836, off: [2, 3], w: 12, t: 2, pt: ['Castelo de Almourol', 'Castelo templário numa pequena ilha do Tejo, rodeado de lendas.'], en: ['Almourol Castle', 'A Templar castle on a small island in the Tagus, wrapped in legends.'] },
  { id: 'obidos', lat: 39.3600, lon: -9.1573, off: [-3, 2], w: 13, t: 2, pt: ['Óbidos', 'Vila medieval cercada por muralhas, oferecida durante séculos às rainhas de Portugal.'], en: ['Óbidos', 'A medieval walled town, given to the queens of Portugal for centuries.'] },
  { id: 'evora', lat: 38.5726, lon: -7.9072, off: [0, 0], w: 26, t: 1, pt: ['Templo Romano de Évora', 'Templo romano do século I, conhecido como Templo de Diana, no centro de Évora.'], en: ['Roman Temple of Évora', 'A 1st-century Roman temple, known as the Temple of Diana, in the centre of Évora.'] },
  { id: 'piedade', lat: 37.0795, lon: -8.6667, off: [0, -2], w: 13, t: 2, pt: ['Ponta da Piedade', 'Falésias douradas, arcos e grutas junto a Lagos, no Algarve.'], en: ['Ponta da Piedade', 'Golden cliffs, arches and sea caves near Lagos, in the Algarve.'] },
  { id: 'saovicente', lat: 37.0230, lon: -8.9966, off: [-2, 2], w: 11, t: 1, pt: ['Cabo de São Vicente', 'Considerado o ponto mais a sudoeste da Europa continental, com o seu farol.'], en: ['Cape St. Vincent', 'Considered the south-westernmost point of mainland Europe, with its lighthouse.'] }
];


const STR = {
  pt: {
    hi: 'Olá! Sou o Camões. Escolhe uma lenda no mapa e levo-te até lá.',
    stop: 'Estamos em {p}. Queres ver o episódio?',
    fog: 'Esta ainda não ta posso contar. Estreia {d}.',
    bye: 'Voltámos ao mapa. Qual é a próxima?',
    ep: 'Lenda {a} de {b}', exit: 'Voltar ao mapa',
    back: 'Voltar ao site', brand: 'Mapa das lendas', menu: 'Lendas', menuH: 'Saltar para uma lenda',
    prev: 'Anterior', next: 'Seguinte', close: 'Fechar', north: 'Virar para norte',
    watch: 'Ver episódio', date: 'Ver data de estreia', pub: 'Publicado', soonK: 'Em breve',
    introK: 'Camões Conta', introH: 'Explora as lendas de Portugal', introP: 'Um mapa para ver onde acontece cada história. Escolhe uma lenda e voa até lá com o Camões.', go: 'Explorar',
    hint: 'Arrasta para explorar e roda para aproximar. Shift e arrasta para rodar.', hintT: 'Arrasta para explorar e afasta dois dedos para aproximar.',
    viewTop: 'Vista de cima', viewTilt: 'Vista inclinada', soundOn: 'Ligar som', soundOff: 'Desligar som',
    ocean: 'Oceano Atlântico', spain: 'Espanha',
    sea1: 'Não mordo, prometo.', sea2: 'Glub glub!', sea3: 'Quem passa pelo meu mar?',
    skip: 'Saltar o mapa e ir para a lista das lendas', listh: 'As lendas do mapa', lmh: 'Pontos icónicos do mapa',
    zin: 'Aproximar', zout: 'Afastar', rl: 'Rodar para a esquerda', rr: 'Rodar para a direita',
    stage: 'Mapa 3D ilustrado das lendas de Portugal. A mesma informação está na lista de texto que vem a seguir.',
    lmtag: 'Ponto icónico', live: 'Lenda {a} de {b}: {t}, {p}.', live0: 'Mapa das lendas. Carrega em Explorar para começar.', live1: 'Mapa aberto. Escolhe uma lenda no mapa ou no menu.',
    soonlist: 'Estreia {d}', lmsay: 'Olha que bonito: {n}!', listLink: 'Ver a lista em texto', toolsAria: 'Controlos do mapa', langTo: 'English', langAria: 'Mudar de idioma', menuClose: 'Fechar menu', menuOpen: 'Abrir lista de lendas'
  },
  en: {
    hi: 'Hello! I am Camões. Pick a legend on the map and I will take you there.',
    stop: 'We are in {p}. Shall we watch the episode?',
    fog: 'I cannot tell you this one yet. It premieres {d}.',
    bye: 'Back on the map. Which one is next?',
    ep: 'Legend {a} of {b}', exit: 'Back to the map',
    back: 'Back to the site', brand: 'Map of the legends', menu: 'Legends', menuH: 'Jump to a legend',
    prev: 'Previous', next: 'Next', close: 'Close', north: 'Face north',
    watch: 'Watch the episode', date: 'See the premiere date', pub: 'Published', soonK: 'Coming soon',
    introK: 'Camões Conta', introH: 'Explore the legends of Portugal', introP: 'A map to see where each story happens. Pick a legend and fly there with Camões.', go: 'Explore',
    hint: 'Drag to explore and use the wheel to zoom. Shift and drag to rotate.', hintT: 'Drag to explore and pinch with two fingers to zoom.',
    viewTop: 'Top view', viewTilt: 'Tilted view', soundOn: 'Turn sound on', soundOff: 'Turn sound off',
    ocean: 'Atlantic Ocean', spain: 'Spain',
    sea1: 'I do not bite, I promise.', sea2: 'Glub glub!', sea3: 'Who sails through my sea?',
    skip: 'Skip the map and go to the list of legends', listh: 'The legends on the map', lmh: 'Landmarks on the map',
    zin: 'Zoom in', zout: 'Zoom out', rl: 'Rotate left', rr: 'Rotate right',
    stage: 'Illustrated 3D map of the legends of Portugal. The same information is in the text list that follows.',
    lmtag: 'Landmark', live: 'Legend {a} of {b}: {t}, {p}.', live0: 'Map of the legends. Press Explore to begin.', live1: 'Map open. Pick a legend on the map or in the menu.',
    soonlist: 'Premieres {d}', lmsay: 'Look at that: {n}!', listLink: 'See the text list', toolsAria: 'Map controls', langTo: 'Português', langAria: 'Change language', menuClose: 'Close menu', menuOpen: 'Open list of legends'
  }
};

const VERT = `
attribute float aH; varying vec2 vUv; varying vec3 vN; varying float vH; varying vec3 vW;
void main(){ vUv=uv; vN=normal; vH=aH; vW=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;

const FRAG = `
precision highp float;
uniform sampler2D tSdf,tReg,tLines,tFade; uniform float uTime,uActive,uAnim; uniform vec3 uBg,uCam,uDeep; uniform vec4 uCl[6]; uniform vec3 uPal[10];
varying vec2 vUv; varying vec3 vN; varying float vH; varying vec3 vW;
const vec3 INK=vec3(.169,.141,.094);
float stroke(float q,float w){ float f=abs(fract(q)-.5); float a=fwidth(q)*1.4+.002; return 1.-smoothstep(w,w+a,f); }
vec3 fogLand(){ return vec3(.84,.79,.64); }
vec3 seaCol(float seaD){
  float es=fwidth(seaD)*1.0+.4;
  vec3 S0=vec3(.64,.84,.82),S1=vec3(.52,.77,.78),S2=vec3(.38,.66,.72);
  vec3 sea=S0; sea=mix(sea,S1,smoothstep(9.-es,9.+es,seaD)); sea=mix(sea,S2,smoothstep(26.-es,26.+es,seaD)); sea=mix(sea,uDeep,smoothstep(58.-es,58.+es,seaD));
  float cl=0.; for(int i=0;i<3;i++){ float T=i==0?9.:(i==1?26.:58.); cl=max(cl,1.-smoothstep(0.,es*1.3,abs(seaD-T))); }
  sea=mix(sea,vec3(1.),cl*.35);
  float t=uTime*uAnim;
  float dcam=length(uCam-vW);
  float q=sin(vW.x*.30+sin(vW.z*.22+t*.4)*1.3)*sin(vW.z*.26-t*.5+sin(vW.x*.09)*2.2);
  float wv=smoothstep(.82,.96,q)*smoothstep(8.,16.,seaD)*(1.-smoothstep(650.,1500.,dcam));
  return mix(sea,vec3(1.),wv*.5);
}
void main(){
  float far=smoothstep(950.,2300.,length(uCam-vW));
  if(vUv.x<0.||vUv.x>1.||vUv.y<0.||vUv.y>1.){
    vec2 cu=clamp(vUv,0.,1.);
    vec4 e0=texture2D(tSdf,cu); float s0=(e0.r*255.-128.)/10.; float l0=1.-smoothstep(-.6,.6,s0);
    vec2 ov=vec2(abs(vUv.x-cu.x)*968.,abs(vUv.y-cu.y)*982.);
    float sd0=e0.g*255./2.4+length(ov)*.9;
    vec3 oc=seaCol(140.);
    gl_FragColor=vec4(mix(oc,uBg,far),1.); return;
  }
  vec4 sd=texture2D(tSdf,vUv); float s=(sd.r*255.-128.)/10.; float seaD=sd.g*255./2.4; float pt=sd.b;
  float aa=fwidth(s)*.9+.03; float landM=1.-smoothstep(-aa,aa,s);
  int id=int(texture2D(tReg,vUv).r*255.+.5);
  vec3 tint=uPal[id];
  vec3 N=normalize(vN); vec3 L=normalize(vec3(-.5,.8,-.42)); float d=dot(N,L);
  float h=max(vH,0.); float e=fwidth(h)*.9+2.5;
  float dry=smoothstep(-80.,330.,vW.z);
  vec3 C0=mix(vec3(.62,.78,.45),vec3(.84,.78,.48),dry*.75);
  vec3 C1=mix(vec3(.74,.80,.48),vec3(.86,.77,.46),dry*.7);
  vec3 C2=mix(vec3(.85,.78,.47),vec3(.84,.70,.42),dry*.6);
  vec3 C3=vec3(.78,.62,.41); vec3 C4=vec3(.64,.49,.35); vec3 C5=vec3(.55,.44,.36); vec3 C6=vec3(.90,.87,.78);
  vec3 land=C0;
  land=mix(land,C1,smoothstep(70.-e,70.+e,h)); land=mix(land,C2,smoothstep(220.-e,220.+e,h)); land=mix(land,C3,smoothstep(480.-e,480.+e,h));
  land=mix(land,C4,smoothstep(820.-e,820.+e,h)); land=mix(land,C5,smoothstep(1250.-e,1250.+e,h)); land=mix(land,C6,smoothstep(1720.-e,1720.+e,h));
  float isPt=smoothstep(.35,.65,pt);
  land=mix(land,tint,.22*isPt);
  float grey=dot(land,vec3(.3,.59,.11));
  vec3 esp=mix(land,vec3(grey),.45); esp=mix(esp,tint,.5);
  land=mix(esp,land,isPt);
  if(id==int(uActive+.5)) land*=1.07;
  float lit=mix(.70,1.10,smoothstep(.18,.5,d)); land*=lit;
  float ang=.62; vec2 hp=vec2(vW.x*cos(ang)+vW.z*sin(ang),-vW.x*sin(ang)+vW.z*cos(ang));
  float shadow=1.-smoothstep(.16,.46,d); float cross_=1.-smoothstep(.04,.2,d);
  float hatch=stroke(hp.x*.55,.09)*shadow*step(25.,h)+stroke(hp.y*.55,.08)*cross_*step(120.,h);
  land=mix(land,INK,clamp(hatch,0.,1.)*.34);
  vec4 ln=texture2D(tLines,vUv); land=mix(land,ln.rgb,ln.a*.95);
  float t=uTime*uAnim;
  vec3 sea=seaCol(seaD);
  float fo=sin(seaD*1.15-t*1.5); float foam=smoothstep(.78,.95,fo)*(1.-smoothstep(3.,15.,seaD))*step(0.,s);
  sea=mix(sea,vec3(1.),foam*.85);
  vec3 col=mix(sea,land,landM);
  float c=1.-smoothstep(.4,.4+aa*1.5,abs(s)); col=mix(col,INK,c*.92);
  float sh=0.; for(int i=0;i<6;i++){ vec4 q=uCl[i]; sh=max(sh,(1.-smoothstep(q.z*.55,q.z,length(vW.xz-q.xy)))*q.w); }
  col*=1.-.2*sh;
  float ed=min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y));
  col=mix(col,seaCol(140.),smoothstep(.12,.8,texture2D(tFade,vUv).r)*landM);
  float edu=min(min(vUv.x*968.,(1.-vUv.x)*968.),min(vUv.y*982.,(1.-vUv.y)*982.));
  col=mix(seaCol(140.),col,smoothstep(0.,70.,edu));
  col=mix(col,uBg,far);
  gl_FragColor=vec4(col,1.);
}`;

// Caminho à pena: cada ponto do percurso vira dois vértices, alargados no ecrã (largura fixa em píxeis, nítida a qualquer zoom).
// A tinta aparece até ao progresso; o resto fica a lápis pontilhado; por baixo há um halo de papel.
// Uma segunda passagem (profundidade invertida) desenha a tracejado claro o troço escondido atrás das serras.
const PVERT = `uniform vec2 uRes; uniform float uW; attribute vec3 aPrev; attribute vec3 aNext; attribute float aSide; attribute float aT; attribute float aDist;
varying float vT; varying float vSide; varying float vDist;
void main(){ vT=aT; vSide=aSide; vDist=aDist; mat4 m=projectionMatrix*modelViewMatrix;
  vec4 c=m*vec4(position,1.), p=m*vec4(aPrev,1.), n=m*vec4(aNext,1.);
  vec2 sc=c.xy/c.w*uRes, sp=p.xy/p.w*uRes, sn=n.xy/n.w*uRes, d1=sc-sp, d2=sn-sc, d=vec2(0.);
  if(dot(d1,d1)>1e-6) d+=normalize(d1); if(dot(d2,d2)>1e-6) d+=normalize(d2); if(dot(d,d)<1e-6) d=vec2(1.,0.);
  d=normalize(d); c.xy+=vec2(-d.y,d.x)*aSide*uW*.5/uRes*c.w; gl_Position=c; }`;
const PFRAG = `uniform float uProg, uW, uPPU, uDpr, uGhost; varying float vT; varying float vSide; varying float vDist;
void main(){ float hw=uW*.5, a=abs(vSide)*hw, s=vDist*uPPU, done=step(vT,uProg);
  vec3 ink=vec3(.169,.141,.094), paper=vec3(.98,.95,.85), pencil=vec3(.36,.30,.23);
  if(uGhost>.5){ float per=11.*uDpr, on=step(fract(s/per),.55), w=1.3*uDpr; float al=on*(1.-smoothstep(w-.8,w+.8,a)); if(al<.01) discard; gl_FragColor=vec4(paper,al*.55); return; }
  float halo=1.-smoothstep(hw-1.2,hw,a);
  float core=1.-smoothstep(1.7*uDpr-.7,1.7*uDpr+.7,a);
  float pd=9.*uDpr, ax=(fract(s/pd)-.5)*pd, pnt=1.-smoothstep(1.5*uDpr-.7,1.5*uDpr+.7,length(vec2(ax,a)));
  float m=mix(pnt,core,done); vec3 col=mix(paper,mix(pencil,ink,done),m);
  float alpha=max(m,halo*mix(.4,.92,done)); if(alpha<.01) discard; gl_FragColor=vec4(col,alpha); }`;

const loadImg = (url) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
const pixels = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data; };
const hex3 = (h, V) => { const n = parseInt(h.replace('#', ''), 16); return new V((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

export async function initMapa(root, ctx) {
  const { EPS, COV, MAPA = {}, tx, out, placeLine, dshort, when, lang } = ctx;
  const base = ctx.base || 'assets/viagem/';
  // outras línguas: assets/i18n/<código>.js traz M3D.STR (textos da interface) e M3D.LM (monumentos); o que faltar cai para português
  const PK = (l) => (ctx.pack && ctx.pack(l)) || null, strCache = {};
  const S = () => { const l = lang(); if (STR[l]) return STR[l]; if (!strCache[l]) { const p = PK(l); strCache[l] = p && p.M3D && p.M3D.STR ? Object.assign({}, STR.pt, p.M3D.STR) : STR.pt; } return strCache[l]; };
  const lmT = (m, l) => m[l] || (((PK(l) || {}).M3D || {}).LM || {})[m.id] || m.pt;
  const LG = () => ctx.langs().find(L => L.code === lang()) || ctx.langs()[0];
  const q = (s) => root.querySelector(s);
  const stage = q('[data-stage]'), canvas = q('[data-canvas]'), world = q('[data-world]');
  let tabNav = false;
  const coarse = matchMedia('(pointer: coarse)'), touchUI = () => coarse.matches && !matchMedia('(pointer: fine)').matches;
  const narrow = matchMedia('(max-width: 52rem)'), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- relevo
  const [meta, imgTerrain, imgSdf, imgReg, imgLines, imgFade] = await Promise.all([
    fetch(base + 'meta.json').then(r => r.json()), loadImg(base + 'terrain.png'), loadImg(base + 'sdf.png'), loadImg(base + 'regions.png'), loadImg(base + 'lines.png'), loadImg(base + 'fade.png')]);
  const TW = meta.W, TH = meta.H, FW = meta.fw, FH = meta.fh;
  const tp = pixels(imgTerrain), rp = pixels(imgReg);
  const hs = new Float32Array(TW * TH), lmA = new Float32Array(TW * TH), reg = new Uint8Array(TW * TH);
  for (let i = 0; i < TW * TH; i++) { hs[i] = ((tp[i * 4] * 256 + tp[i * 4 + 1]) / 65535) * meta.hrange + meta.hmin; lmA[i] = tp[i * 4 + 2] / 255; reg[i] = rp[i * 4]; }
  const X0 = -FW / 2, Z0 = -FH / 2;
  const svgToW = (sx, sy) => [sx - meta.mx - FW / 2, sy - meta.my - FH / 2];
  const llToW = (lon, lat) => svgToW(meta.mx + (lon - meta.lon0) * meta.kx, meta.my + (meta.lat1 - lat) * meta.ky);
  const bil = (arr, fx, fy) => { fx = clamp(fx, 0, TW - 1.001); fy = clamp(fy, 0, TH - 1.001); const x = fx | 0, y = fy | 0, a = fx - x, b = fy - y, i = y * TW + x; return lerp(lerp(arr[i], arr[i + 1], a), lerp(arr[i + TW], arr[i + TW + 1], a), b); };
  const heightAtUV = (u, v) => { const fx = u * (TW - 1), fy = v * (TH - 1), l = bil(lmA, fx, fy), h = bil(hs, fx, fy); return Math.max(h, 0) * EX * clamp((l - .3) / .4, 0, 1); };
  const ground = (x, z) => heightAtUV(clamp((x - X0) / FW, 0, 1), clamp((z - Z0) / FH, 0, 1));
  const regionAt = (x, z) => { const u = clamp((x - X0) / FW, 0, 1), v = clamp((z - Z0) / FH, 0, 1); return reg[Math.round(v * (TH - 1)) * TW + Math.round(u * (TW - 1))]; };

  // ---------- renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !narrow.matches, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('sem WebGL2');
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  let dpr = 1, dprDrop = 0;
  const dprFor = (w, h) => Math.max(1, clamp(Math.sqrt((touchUI() ? 2.4e6 : 5e6) / Math.max(1, w * h)), 1, Math.min(devicePixelRatio || 1, 2)) - dprDrop);
  const BG = new THREE.Color().setRGB(0x16 / 255, 0x45 / 255, 0x5a / 255, THREE.LinearSRGBColorSpace);
  const scene = new THREE.Scene(); scene.background = BG;
  scene.fog = new THREE.Fog(BG, 1500, 3100);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 4, 6000);
  const V3 = THREE.Vector3;

  const GN = narrow.matches ? 340 : 500, GM = Math.round(GN * TH / TW);
  const pos = new Float32Array(GN * GM * 3), uvs = new Float32Array(GN * GM * 2), aH = new Float32Array(GN * GM);
  for (let j = 0; j < GM; j++) for (let i = 0; i < GN; i++) {
    const u = i / (GN - 1), v = j / (GM - 1), k = j * GN + i, y = heightAtUV(u, v);
    pos[k * 3] = X0 + u * FW; pos[k * 3 + 1] = y; pos[k * 3 + 2] = Z0 + v * FH; uvs[k * 2] = u; uvs[k * 2 + 1] = v;
    aH[k] = bil(hs, u * (TW - 1), v * (TH - 1));
  }
  const idx = new Uint32Array((GN - 1) * (GM - 1) * 6); let n = 0;
  for (let j = 0; j < GM - 1; j++) for (let i = 0; i < GN - 1; i++) { const a = j * GN + i, b = a + 1, c = a + GN, d = c + 1; idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); geo.setAttribute('aH', new THREE.BufferAttribute(aH, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();

  const mkTex = (img, o = {}) => { const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = o.nearest ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = o.nearest ? THREE.NearestFilter : (o.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter); t.generateMipmaps = !!o.mips; t.anisotropy = o.mips ? 4 : 1; t.needsUpdate = true; return t; };
  const pal = ['#0b2230', ...REGCOL.slice(1), '#d9cfb0'].map(h => hex3(h, V3));
  const clouds = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 60, 0));
  const uni = { tSdf: { value: mkTex(imgSdf) }, tReg: { value: mkTex(imgReg, { nearest: true }) }, tLines: { value: mkTex(imgLines, { mips: true }) }, tFade: { value: mkTex(imgFade) }, uTime: { value: 0 }, uAnim: { value: reduced ? 0 : 1 }, uActive: { value: 0 }, uBg: { value: new V3(BG.r, BG.g, BG.b) }, uDeep: { value: hex3('#2f7790', V3) }, uCam: { value: new V3() }, uCl: { value: clouds }, uPal: { value: pal } };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uni, fog: false });
  scene.add(new THREE.Mesh(geo, mat));
  { // mar à volta do mapa, para nunca se ver o fim do mundo
    const R = 4200, p = new Float32Array([-R, -.4, -R, R, -.4, -R, -R, -.4, R, R, -.4, R]), u = new Float32Array([(-R - X0) / FW, (-R - Z0) / FH, (R - X0) / FW, (-R - Z0) / FH, (-R - X0) / FW, (R - Z0) / FH, (R - X0) / FW, (R - Z0) / FH]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(4), 1)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 2, 1, 1, 2, 3]);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m);
  }

  // ---------- figuras dentro da cena (ficam coladas ao terreno)
  const QUAD = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
  const texL = new THREE.TextureLoader();
  const figs = [];
  function fig(url, o) {
    const m = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: o.at != null ? o.at : .35, depthWrite: o.dw !== false, toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(QUAD, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = o.order || 0;
    scene.add(mesh);
    const f = Object.assign({ mesh, ar: 1, w: o.w || 10, lift: 0, minPx: 0, grow: 1, dmin: 0, dmax: 1e5, sc: 1, show: 0 }, o);
    if (o.canvas) { const t = new THREE.CanvasTexture(o.canvas); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; m.map = t; m.needsUpdate = true; f.ar = o.canvas.height / o.canvas.width; f.tex = t; }
    else texL.load(url, t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; m.map = t; m.needsUpdate = true; f.ar = t.image.height / t.image.width; });
    figs.push(f); return f;
  }
  const pt4 = [new V3(-.5, 0, 0), new V3(.5, 0, 0), new V3(-.5, 1, 0), new V3(.5, 1, 0)], tmp = new V3();

  // monumentos
  const lms = LM.map(m => {
    const p = llToW(m.lon, m.lat), off = m.off || [0, 0];
    const f = fig(base + 'lm/' + m.id + '.webp', { w: m.w, x: p[0] + off[0], z: p[1] + off[1], minPx: m.t === 1 ? 84 : 62, grow: 3.2, maxPx: m.t === 1 ? 300 : 230, maxPxN: m.t === 1 ? 190 : 150, at: .03, dw: false, order: 1, dmax: m.t === 1 ? 3400 : 620 });
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'vhit'; btn.setAttribute('aria-haspopup', 'dialog');
    const lbl = document.createElement('span'); lbl.className = 'lbl'; btn.appendChild(lbl); world.appendChild(btn);
    const L = { m, f, btn, lbl }; f.btn = btn;
    btn.addEventListener('click', () => showLM(L));
    return L;
  });
  // navios e criaturas
  const ships = [
    { n: 'nau', w: 24, a: [-336, -150], b: [-250, -116], t: 0, sp: .010 },
    { n: 'caravela', w: 20, a: [-352, 118], b: [-268, 152], t: .5, sp: .013 },
    { n: 'caravela', w: 17, a: [-258, 382], b: [-168, 398], t: .2, sp: .009 }
  ].map(s => { s.f = fig(base + 'sea/' + s.n + '.webp', { w: s.w, x: s.a[0], z: s.a[1], minPx: 30, grow: 1.8, dmax: 3200 }); return s; });
  const crit = [
    { n: 'serpente', w: 34, x: -330, z: -196, say: 'sea1' },
    { n: 'baleia', w: 28, x: -368, z: 16, say: 'sea2' },
    { n: 'adamastor', w: 38, x: -384, z: 292, say: 'sea3' }
  ].map(c => {
    c.f = fig(base + 'sea/' + c.n + '.webp', { w: c.w, x: c.x, z: c.z, minPx: 34, grow: 1.8, dmax: 3200 });
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'vhit'; world.appendChild(btn);
    btn.addEventListener('click', () => bubble(c.f, S()[c.say]));
    c.f.btn = btn; return c;
  });
  // nuvens
  const cl = [];
  for (let i = 0; i < 6; i++) {
    const f = fig(base + 'sea/nuvem.webp', { w: 38 + (i % 3) * 12, x: -430 + i * 168, z: -400 + ((i * 337) % 820), lift: 72 + (i % 3) * 18, at: .04, dw: false, order: 2, minPx: 30, grow: 1.5, dmin: 150, dmax: 2800 });
    f.vx = (6 + i * 1.7) * (i % 2 ? 1 : -1) * .5; f.gate = () => rig.d > 460; cl.push(f);
  }
  // Camões no canto: moldura fixa com poses e fala, fora do mapa
  const camBox = document.createElement('div'); camBox.className = 'vcambox';
  camBox.innerHTML = `<button type="button" class="fig">${POSES.map(p => `<img data-p="${p}" src="${base}cam/cam_${p}.webp" alt="" decoding="async">`).join('')}<span class="plq" aria-hidden="true">Camões</span></button><div class="say" aria-hidden="true" hidden></div>`;
  stage.appendChild(camBox);
  const camImgs = {}; camBox.querySelectorAll('img').forEach(i => camImgs[i.dataset.p] = i);
  const camFig = camBox.querySelector('.fig'), camSay = camBox.querySelector('.say');
  camFig.setAttribute('aria-label', 'Camões');
  const cam = { pose: 'idle', hold: 0, lastAct: 0, introDone: false };
  let sayT = 0;
  function say(txt, ms = 6500) { camSay.textContent = txt; camSay.hidden = false; clearTimeout(sayT); sayT = setTimeout(() => { camSay.hidden = true }, ms); }
  function setPose(p, _d, ms = 0) {
    cam.want = p;
    if (p !== cam.pose && !(camImgs[p].complete && camImgs[p].naturalWidth)) { camImgs[p].addEventListener('load', () => { if (cam.want === p) setPose(p, _d, ms); }, { once: true }); return; }
    if (p !== cam.pose) { camImgs[cam.pose].classList.remove('on'); camImgs[p].classList.add('on'); cam.pose = p; camBox.classList.toggle('walking', p === 'walk'); camFig.classList.remove('pop'); void camFig.offsetWidth; camFig.classList.add('pop'); }
    if (p !== 'write') cam.lastAct = performance.now();
    cam.hold = ms ? performance.now() + ms : 0;
  }
  camImgs.idle.classList.add('on');
  // ---------- paragens e percurso
  const stops = EPS.filter(e => (e.lat != null && e.lon != null) || FOGPOS[e.id]).sort((a, b) => a.n - b.n).map(e => {
    const p = e.lat != null ? llToW(e.lon, e.lat) : llToW(FOGPOS[e.id].lon, FOGPOS[e.id].lat);
    return { e, x: p[0], z: p[1] };
  });
  const SEG = 70, pathPts = [];
  if (stops.length > 1) {
    // cada troço é um arco (Bézier) que dobra sempre para a esquerda de quem viaja: ida e volta ficam lado a lado, sem se sobrepor
    for (let sg = 0; sg < stops.length - 1; sg++) {
      const a = stops[sg], b = stops[sg + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), off = L > 40 ? Math.min(L * .22, 120) : 0;
      const cx = (a.x + b.x) / 2 + (-dz / (L || 1)) * off, cz = (a.z + b.z) / 2 + (dx / (L || 1)) * off;
      for (let i = sg ? 1 : 0; i <= SEG; i++) { const t = i / SEG, m = 1 - t; pathPts.push([m * m * a.x + 2 * m * t * cx + t * t * b.x, m * m * a.z + 2 * m * t * cz + t * t * b.z]); }
    }
  }
  const pathAt = (seg, u) => { const f = clamp(u, 0, 1) * SEG, i = Math.min(Math.floor(f), SEG - 1), a = pathPts[seg * SEG + i], b = pathPts[seg * SEG + i + 1], t = f - i; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
  let pathMat = null, ghostMat = null;
  const pathU = { uRes: { value: new THREE.Vector2(1, 1) }, uW: { value: 9 }, uProg: { value: 0 }, uPPU: { value: 1 }, uDpr: { value: 1 }, uGhost: { value: 0 } };
  if (pathPts.length > 1) {
    const n = pathPts.length, P = pathPts.map(p => [p[0], ground(p[0], p[1]) + 1.4, p[1]]);
    const pos = new Float32Array(n * 6), prv = new Float32Array(n * 6), nxt = new Float32Array(n * 6), side = new Float32Array(n * 2), at = new Float32Array(n * 2), dist = new Float32Array(n * 2), idx = [];
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const c = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
      if (i) acc += Math.hypot(c[0] - a[0], c[2] - a[2]);
      for (let s = 0; s < 2; s++) { const k = i * 2 + s; pos.set(c, k * 3); prv.set(a, k * 3); nxt.set(b, k * 3); side[k] = s ? 1 : -1; at[k] = i / (n - 1); dist[k] = acc; }
      if (i < n - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('aPrev', new THREE.BufferAttribute(prv, 3)); pg.setAttribute('aNext', new THREE.BufferAttribute(nxt, 3));
    pg.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); pg.setAttribute('aT', new THREE.BufferAttribute(at, 1)); pg.setAttribute('aDist', new THREE.BufferAttribute(dist, 1)); pg.setIndex(idx);
    pathMat = new THREE.ShaderMaterial({ vertexShader: PVERT, fragmentShader: PFRAG, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: pathU });
    ghostMat = new THREE.ShaderMaterial({ vertexShader: PVERT, fragmentShader: PFRAG, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, fog: false, side: THREE.DoubleSide, uniforms: Object.assign({}, pathU, { uGhost: { value: 1 } }) });
    const ink = new THREE.Mesh(pg, pathMat), ghost = new THREE.Mesh(pg, ghostMat);
    ink.frustumCulled = ghost.frustumCulled = false; ink.renderOrder = 2; ghost.renderOrder = 1; scene.add(ghost, ink);
  }
  let pathProg = 0;

  // ---------- estado, câmara e elementos da página
  const PT = 50, PTOP = 82, FLYH = [-8, 10, -6, 8];
  const rig = { x: 0, z: 0, d: 1500, p: 84, h: 0 }, tgt = { x: 0, z: 0, d: 1500, p: 84, h: 0 };
  let vw = 1, vh = 1, mode = 'intro', activeStop = 0, fly = null, slowUntil = 0, shX = 0, shY = 0, topK = 0, userMoved = false;
  let running = false, raf = 0, last = 0, started = false, frames = 0, fpsT = 0, inView = false, lastReg = -1, ppuK = 800;
  const fitDist = () => { const asp = vw / vh, t = Math.tan(FOV * D2R / 2); return clamp(Math.max(FH * .72 / (2 * t), (FW * (asp < 1 ? .46 : .95)) / (2 * t * asp)), 600, 1900); };
  const overview = () => ({ x: 0, z: 0, d: fitDist() * .82, p: PT, h: 0 });
  const introCam = () => ({ x: 0, z: 0, d: fitDist() * 1.28, p: PTOP, h: 0 });
  const shotOf = (i) => { const s = stops[i - 1]; return { x: s.x, z: s.z, d: 190, p: 52, h: FLYH[(i - 1) % 4] }; };
  const lastOut = stops.reduce((a, s, i) => out(s.e) ? i + 1 : a, 0);

  const hud = q('[data-hud]'), intro = q('[data-intro]'), btnGo = q('[data-go]'), card = q('[data-card]'), menu = q('[data-menu]'), menuBtn = q('[data-menubtn]'), tip = q('[data-hint]'),
    live = q('[data-live]'), compass = q('[data-compass]'), mini = q('[data-mini]'), btnView = q('[data-view]'), btnSnd = q('[data-sound]'), btnLang = q('[data-lang]'),
    cur = q('[data-cur]'), menuList = q('[data-menu-list]');

  // ---------- pontos pulsantes: um anel a crescer à volta de cada lenda
  const ringInk = new THREE.RingGeometry(.64, 1, 64), ringGold = new THREE.RingGeometry(.73, .93, 64); ringInk.rotateX(-Math.PI / 2); ringGold.rotateX(-Math.PI / 2);
  const rings = stops.map(s => {
    const o = out(s.e);
    const mk = (geo, col, ord) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); m.frustumCulled = false; m.renderOrder = ord; scene.add(m); return m; };
    const gold = o ? 0xfff0b8 : 0xf2f8fa;
    return { m: [mk(ringInk, 0x1c1608, 1), mk(ringGold, gold, 1.1), mk(ringInk, 0x1c1608, 1), mk(ringGold, gold, 1.1)], hot: 0, vis: 0 };
  });
  function updateRings(now) {
    for (let i = 0; i < rings.length; i++) {
      const R = rings[i], st = stops[i], c = camera.position, dist = Math.hypot(c.x - st.x, c.y, c.z - st.z);
      R.vis += ((mode === 'intro' || activeStop === i + 1 ? 0 : 1) - R.vis) * .14;
      const base = clamp(dist * .03, 6, 46), gy = ground(st.x, st.z) + 2.2, hot = R.hot ? 1.18 : 1;
      R.m.forEach((m, j) => {
        const k = j >> 1, ink = !(j & 1), t = reduced ? (k ? 1 : .42) : ((now / (R.hot ? 1100 : 1900)) + k * .5) % 1;
        m.position.set(st.x, gy, st.z); m.scale.setScalar(base * (.32 + t * 1.05) * hot);
        const o = (1 - t) * (1 - t) * (ink ? .55 : .95) * R.vis; m.material.opacity = o; m.visible = o > .015;
      });
    }
  }

  // ---------- gaivotas: desenhadas em código, duas posições de asas
  function gullCanvas(up) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round';
    const y1 = up ? 9 : 42, yc = up ? 24 : 31;
    const wing = (sx) => { g.beginPath(); g.moveTo(64, 36); g.quadraticCurveTo(64 + sx * 22, yc - 11, 64 + sx * 54, y1); g.quadraticCurveTo(64 + sx * 36, yc + 5, 64, 41); g.closePath(); };
    g.strokeStyle = '#2b2418'; g.lineWidth = 7; wing(-1); g.stroke(); wing(1); g.stroke(); g.beginPath(); g.ellipse(64, 40, 9, 6, 0, 0, 7); g.stroke();
    g.fillStyle = '#fbf6e8'; wing(-1); g.fill(); wing(1); g.fill(); g.beginPath(); g.ellipse(64, 40, 9, 6, 0, 0, 7); g.fill();
    return c;
  }
  const gullCv = [gullCanvas(true), gullCanvas(false)];
  const gulls = [[-9.95, 38.55, 16, .34, 0], [-9.85, 38.85, 11, -.42, 2.1], [-9.7, 40.2, 14, .3, 4], [-9.15, 41.3, 12, -.36, 1.1], [-9.75, 39.4, 13, .31, 5.3], [-9.25, 37.05, 12, -.28, 3.3]].map(g => {
    const p = llToW(g[0], g[1]);
    const f = fig('', { canvas: gullCv[0], w: 8, x: p[0], z: p[1], lift: 38, at: .08, dw: false, order: 2, minPx: 22, grow: 2.2, dmin: 60, dmax: 2300 });
    const t2 = new THREE.CanvasTexture(gullCv[1]); t2.colorSpace = THREE.NoColorSpace; t2.anisotropy = 4; t2.minFilter = THREE.LinearMipmapLinearFilter; t2.generateMipmaps = true; f.tex2 = t2;
    return { f, cx: p[0], cz: p[1], r: g[2], w: g[3], ph: g[4] };
  });
  function updateGulls(now) {
    const t = now / 1000;
    gulls.forEach(G => {
      const a = reduced ? G.ph : t * G.w + G.ph;
      G.f.x = G.cx + Math.cos(a) * G.r; G.f.z = G.cz + Math.sin(a) * G.r * .7; G.f.lift = 38 + (reduced ? 0 : Math.sin(t * 1.6 + G.ph) * 3);
      G.f.mesh.material.map = reduced || Math.floor(t * 5 + G.ph * 2) % 2 ? G.f.tex : G.f.tex2;
    });
  }

  // ---------- som (opcional, começa desligado): um clique suave e o mar ao longe, tudo gerado no navegador
  const snd = { on: false, ac: null, master: null, ok: !!(window.AudioContext || window.webkitAudioContext) };
  function sndInit() {
    if (snd.ac || !snd.ok) return;
    const AC = window.AudioContext || window.webkitAudioContext; snd.ac = new AC();
    const ac = snd.ac, master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination); snd.master = master;
    const len = ac.sampleRate * 3, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); let lastv = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; lastv = (lastv + .02 * w) / 1.02; d[i] = lastv * 3.2; }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const g = ac.createGain(); g.gain.value = .26;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .11; lg.gain.value = .16; lfo.connect(lg); lg.connect(g.gain);
    src.connect(lp); lp.connect(g); g.connect(master); src.start(); lfo.start();
  }
  function tick(f0 = 880) {
    if (!snd.on || !snd.ac) return; const ac = snd.ac, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * .6, t + .09);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + .12);
    o.connect(g); g.connect(snd.master); o.start(t); o.stop(t + .14);
  }
  function setSound(on) {
    if (on && !snd.ok) return; snd.on = on;
    if (on) { sndInit(); snd.ac.resume(); }
    if (snd.master) { const t = snd.ac.currentTime; snd.master.gain.cancelScheduledValues(t); snd.master.gain.setTargetAtTime(on ? .5 : 0, t, .25); }
    btnSnd.setAttribute('aria-pressed', String(on)); if (on) tick(990);
  }
  if (!snd.ok) btnSnd.hidden = true;
  // ---------- etiquetas em HTML
  const labels = [];
  const mkL = (cls, html, o) => { const el = document.createElement('div'); el.className = 'vl ' + cls; el.innerHTML = html; el.style.visibility = 'hidden'; el.setAttribute('aria-hidden', 'true'); world.appendChild(el); const it = Object.assign({ el, lift: 0, dmin: 0, dmax: 1e5, pri: 5 }, o); labels.push(it); return it; };
  meta.cities.forEach(c => { const p = svgToW(c.x, c.y); if (stops.some(s => Math.hypot(s.x - p[0], s.z - p[1]) < 18)) return; mkL('vcity' + (c.big ? ' big' : ''), `<i></i><span>${c.n}</span>`, { x: p[0], z: p[1], dmax: c.big ? 760 : 300, pri: c.big ? 2 : 3 }); });
  meta.capes.forEach(c => { const p = svgToW(c[1], c[2]); mkL('vcape', `<span>${c[0]}</span>`, { x: p[0], z: p[1], dmax: 380, pri: 4 }); });
  meta.regs.forEach(r => { const p = svgToW(r[1], r[2]); mkL('vreg', `<span>${r[0]}</span>`, { x: p[0], z: p[1], dmin: 520, dmax: 2300, lift: 4, pri: 5 }); });
  const ocL = mkL('vsea', '', { x: -286, z: 70, dmin: 300, dmax: 2600, pri: 6 }), esL = mkL('vsea', '', { x: 250, z: 150, dmin: 480, dmax: 2600, pri: 6 });

  // medalhões das lendas: desenhados dentro da cena 3D (sprites com profundidade, como os monumentos)
  // o botão invisível por cima mantém o clique, o teclado e o leitor de ecrã
  const ldI = src => new Promise(r => { const im = new Image(); im.decoding = 'async'; im.onload = () => r(im); im.onerror = () => r(null); im.src = src; });
  const GOLD = (g, x0, y0, x1, y1, st) => { const gr = g.createLinearGradient(x0, y0, x1, y1); st.forEach((c, i) => gr.addColorStop(i / (st.length - 1), c)); return gr; };
  function drawMedal(cv, cover, sq) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, cx = W / 2, cy = 172, R = 150;
    g.clearRect(0, 0, W, H);
    // espigão dourado que assenta no terreno
    g.beginPath(); g.moveTo(cx - 13, cy + R - 20); g.lineTo(cx + 13, cy + R - 20); g.lineTo(cx + 9, H - 40); g.lineTo(cx + 4, H - 6); g.quadraticCurveTo(cx, H - 1, cx - 4, H - 6); g.lineTo(cx - 9, H - 40); g.closePath();
    g.fillStyle = GOLD(g, cx - 13, 0, cx + 13, 0, ['#5e4214', '#c99a3c', '#fbe7a6', '#b8892e', '#4a3410']); g.fill();
    // anel decorativo na haste
    g.beginPath(); g.ellipse(cx, cy + R + 20, 22, 9, 0, 0, Math.PI * 2); g.fillStyle = GOLD(g, cx - 22, 0, cx + 22, 0, ['#6e4e18', '#f6dc8e', '#8a6420']); g.fill();
    // sombra do medalhão sobre o espigão
    g.save(); g.shadowColor = 'rgba(20,14,4,.55)'; g.shadowBlur = 26; g.shadowOffsetY = 10;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fillStyle = '#8a6420'; g.fill(); g.restore();
    // aro exterior (ouro com luz de cima à esquerda)
    let rg = g.createRadialGradient(cx - R * .45, cy - R * .5, R * .1, cx, cy, R);
    rg.addColorStop(0, '#fff3c4'); rg.addColorStop(.45, '#e6c169'); rg.addColorStop(.82, '#b0812a'); rg.addColorStop(1, '#5c4012');
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fillStyle = rg; g.fill();
    // chanfro interior (luz invertida dá relevo)
    g.beginPath(); g.arc(cx, cy, R * .86, 0, Math.PI * 2); g.fillStyle = GOLD(g, cx - R, cy - R, cx + R, cy + R, ['#6e4e18', '#b8892e', '#f6dc8e']); g.fill();
    // pequenas cravações à volta
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = cx + Math.cos(a) * R * .93, y = cy + Math.sin(a) * R * .93; const d = g.createRadialGradient(x - 2, y - 2, .5, x, y, 6); d.addColorStop(0, '#fffbe8'); d.addColorStop(1, '#8a6420'); g.beginPath(); g.arc(x, y, 5.5, 0, Math.PI * 2); g.fillStyle = d; g.fill(); }
    // capa do episódio dentro do medalhão
    const r2 = R * .78;
    g.save(); g.beginPath(); g.arc(cx, cy, r2, 0, Math.PI * 2); g.clip();
    if (cover && sq) g.drawImage(cover, cx - r2, cy - r2, r2 * 2, r2 * 2);
    else if (cover) { const s = Math.min(cover.width, cover.height * .62), sx = (cover.width - s) / 2, sy = cover.height * .14; g.drawImage(cover, sx, sy, s, s, cx - r2, cy - r2, r2 * 2, r2 * 2); }
    else { g.fillStyle = '#163847'; g.fillRect(cx - r2, cy - r2, r2 * 2, r2 * 2); }
    const ins = g.createRadialGradient(cx, cy, r2 * .55, cx, cy, r2); ins.addColorStop(0, 'rgba(0,0,0,0)'); ins.addColorStop(1, 'rgba(10,8,2,.5)'); g.fillStyle = ins; g.fillRect(cx - r2, cy - r2, r2 * 2, r2 * 2);
    // brilho de vidro
    const gl = g.createLinearGradient(cx - r2, cy - r2, cx, cy); gl.addColorStop(0, 'rgba(255,255,255,.38)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.beginPath(); g.ellipse(cx - r2 * .28, cy - r2 * .42, r2 * .62, r2 * .34, -.6, 0, Math.PI * 2); g.fillStyle = gl; g.fill();
    g.restore();
    g.lineWidth = 3; g.strokeStyle = 'rgba(60,40,10,.75)'; g.beginPath(); g.arc(cx, cy, r2, 0, Math.PI * 2); g.stroke();
  }
  function drawFog(cv, cloud) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    if (cloud) { const w = W * .98, h = w * cloud.height / cloud.width; g.drawImage(cloud, (W - w) / 2, H - h - 6, w, h); }
    g.font = '400 230px "IM Fell English", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const y = H * .6; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = 'rgba(43,36,24,.85)'; g.strokeText('?', W / 2, y);
    g.fillStyle = GOLD(g, 0, y - 80, 0, y + 80, ['#fff3c4', '#e6c169', '#a8792a']); g.fillText('?', W / 2, y);
  }
  const pins = stops.map((s, i) => {
    const o = out(s.e), cv = document.createElement('canvas');
    if (o) { cv.width = 384; cv.height = 720; drawMedal(cv, null); } else { cv.width = 420; cv.height = 300; drawFog(cv, null); }
    const f = fig('', o ? { canvas: cv, w: 15, x: s.x + (PINOFF[s.e.id] || [0, 0])[0], z: s.z + (PINOFF[s.e.id] || [0, 0])[1], minPx: 120, maxPx: 230, maxPxN: 160, grow: 3.4, order: 3, face: true } : { canvas: cv, w: 30, x: s.x, z: s.z, lift: 2, minPx: 70, maxPx: 120, maxPxN: 100, grow: 3, order: 3, face: true });
    const redraw = () => { f.tex.needsUpdate = true; need(); };
    if (o) { const mm = MAPA[s.e.id] && MAPA[s.e.id].m; ldI(mm || (COV[s.e.id] || '').replace(/\.jpg$/, '_m.webp') || '').then(im => { drawMedal(cv, im, !!(mm && im)); redraw(); }); }
    else Promise.all([ldI(base + 'sea/nuvem.webp'), document.fonts ? document.fonts.load('400 230px "IM Fell English"').catch(() => 0) : 0]).then(([im]) => { drawFog(cv, im); redraw(); });
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'vhit vpinhit'; world.appendChild(btn); f.btn = btn;
    btn.addEventListener('click', () => { tick(720); focusStop(i + 1); });
    const hot = (v) => () => { rings[i].hot = v; need(); };
    btn.addEventListener('pointerenter', hot(1)); btn.addEventListener('pointerleave', hot(0)); btn.addEventListener('focus', hot(1)); btn.addEventListener('blur', hot(0));
    const cap = mkL('vpcap' + (o ? '' : ' soon'), '<span></span>', { x: s.x, z: s.z, pri: 0 });
    return { f, btn, cap };
  });

  // ---------- Camões
  const bub = document.createElement('div'); bub.className = 'vbub'; bub.hidden = true; bub.setAttribute('role', 'status'); world.appendChild(bub);
  let bubT = 0, bubF = null;
  function bubble(f, txt, ms = 6000) { bubF = f; bub.textContent = txt; bub.hidden = false; clearTimeout(bubT); bubT = setTimeout(() => { bub.hidden = true; bubF = null }, ms); }
  const sayStop = (st) => out(st.e) ? S().stop.replace('{p}', tx(st.e).place || '') : S().fog.replace('{d}', dshort(st.e));
  camFig.addEventListener('click', () => { setPose('wave', 0, 2200); say(activeStop ? sayStop(stops[activeStop - 1]) : S().hi); });

  // ---------- cartão do monumento
  const lmCard = document.createElement('div'); lmCard.className = 'vlmc'; lmCard.hidden = true; lmCard.setAttribute('role', 'dialog'); lmCard.setAttribute('aria-modal', 'false');
  lmCard.innerHTML = '<button type="button" class="x"></button><span class="th" aria-hidden="true"><img alt="" decoding="async" draggable="false"></span><div class="tx"><b class="tag"></b><h4></h4><p></p></div>'; stage.appendChild(lmCard);
  let lmActive = null;
  function showLM(L) {
    lmActive = L; const T = lmT(L.m, lang());
    lmCard.querySelector('.th img').src = base + 'lm/' + L.m.id + '.webp'; lmCard.querySelector('h4').textContent = T[0]; lmCard.querySelector('p').textContent = T[1];
    lmCard.querySelector('.tag').textContent = S().lmtag; const x = lmCard.querySelector('.x'); x.setAttribute('aria-label', S().close);
    lmCard.setAttribute('aria-label', T[0]); lmCard.hidden = false; lms.forEach(o => o.btn.setAttribute('aria-expanded', String(o === L)));
    bub.hidden = true; tick(1040);
    setPose('point', 0, 9000); say(S().lmsay.replace('{n}', T[0]), 5000);
    announce(T[0] + '. ' + T[1]);
  }
  function hideLM() { if (!lmActive) return; lmActive = null; lmCard.hidden = true; lms.forEach(o => o.btn.setAttribute('aria-expanded', 'false')); }
  lmCard.querySelector('.x').addEventListener('click', () => { const b = lmActive && lmActive.btn; hideLM(); b && b.focus(); });


  // ---------- texto e listas
  const ROM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
  function announce(t) { live.textContent = ''; setTimeout(() => live.textContent = t, 60); }
  const siteLink = (hash) => 'index.html' + (lang() === 'pt' ? '' : '?lang=' + lang()) + (hash || '');
  const mc = mini.querySelector('canvas'), mx = mc.getContext('2d'); mc.width = 108; mc.height = Math.round(108 * TH / TW);
  { const id = mx.createImageData(mc.width, mc.height); for (let y = 0; y < mc.height; y++) for (let x = 0; x < mc.width; x++) { const r = reg[Math.floor(y / mc.height * TH) * TW + Math.floor(x / mc.width * TW)], k = (y * mc.width + x) * 4; if (r === 0) { id.data[k + 3] = 0 } else { const c = r === 9 ? [150, 140, 112] : [226, 196, 120]; id.data[k] = c[0]; id.data[k + 1] = c[1]; id.data[k + 2] = c[2]; id.data[k + 3] = 255 } } mx.putImageData(id, 0, 0); }
  const miniBase = mx.getImageData(0, 0, mc.width, mc.height);
  function drawMini() { mx.putImageData(miniBase, 0, 0); stops.forEach((s, i) => { const x = (s.x - X0) / FW * mc.width, y = (s.z - Z0) / FH * mc.height; mx.beginPath(); mx.arc(x, y, activeStop === i + 1 ? 4.2 : 3, 0, 7); mx.fillStyle = out(s.e) ? '#d6ab4f' : '#d3dcdb'; mx.fill(); mx.strokeStyle = '#0b2230'; mx.lineWidth = 1.2; mx.stroke(); }); const x = (rig.x - X0) / FW * mc.width, y = (rig.z - Z0) / FH * mc.height; mx.beginPath(); mx.arc(x, y, 6, 0, 7); mx.strokeStyle = '#f6edcf'; mx.lineWidth = 2; mx.stroke(); }

  function buildH1() {
    const h1 = q('[data-h1]'), t = S().introH; let i = 0; h1.setAttribute('aria-label', t);
    h1.innerHTML = t.split(' ').map(w => `<span class="w" aria-hidden="true">${[...w].map(c => `<span style="--i:${i++}">${c}</span>`).join('')}</span>`).join(' ');
  }
  function buildMenu() {
    menuList.innerHTML = '';
    stops.forEach((s, i) => {
      const e = s.e, o = out(e), X = tx(e), b = document.createElement('button'); b.type = 'button'; b.className = 'mi' + (o ? '' : ' soon'); b.dataset.i = i + 1;
      const n = document.createElement('b'); n.textContent = ROM[e.n] || e.n; const t = document.createElement('span'); t.className = 't'; t.textContent = X.t; const p = document.createElement('small'); p.textContent = o ? placeLine(e) : S().soonlist.replace('{d}', dshort(e));
      const w = document.createElement('span'); w.className = 'tw'; w.append(t, p); b.append(n, w); b.setAttribute('aria-current', String(activeStop === i + 1)); menuList.appendChild(b);
    });
  }
  menuList.addEventListener('click', ev => { const b = ev.target.closest('.mi'); if (!b) return; const i = +b.dataset.i; setMenu(false); if (mode === 'intro') begin(true); focusStop(i); });

  // ---------- menu das lendas
  let menuOn = false;
  function setMenu(on, back) {
    if (on === menuOn) return; menuOn = on; menu.hidden = !on; menuBtn.setAttribute('aria-expanded', String(on)); root.classList.toggle('is-menu', on); tick(on ? 900 : 700);
    if (on) { const c = menuList.querySelector('[aria-current="true"]') || menuList.querySelector('button'); c && c.focus(); } else if (back) menuBtn.focus();
    need();
  }
  menuBtn.addEventListener('click', () => setMenu(!menuOn, true));
  menu.querySelector('[data-menuclose]').addEventListener('click', () => setMenu(false, true));
  document.addEventListener('pointerdown', ev => { if (menuOn && !ev.target.closest('[data-menu],[data-menubtn]')) setMenu(false); }, true);
  menu.addEventListener('keydown', ev => {
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return; const bs = [...menu.querySelectorAll('button.mi')], i = bs.indexOf(document.activeElement); if (i < 0) return;
    bs[(i + (ev.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus(); ev.preventDefault();
  });

  // ---------- dica de arrastar
  let hintT = 0;
  function showHint() { tip.hidden = false; void tip.offsetWidth; tip.classList.add('in'); clearTimeout(hintT); hintT = setTimeout(hideHint, 8500); }
  function hideHint() { clearTimeout(hintT); tip.classList.remove('in'); setTimeout(() => { if (!tip.classList.contains('in')) tip.hidden = true; }, 450); }

  // ---------- entrada: Explorar
  function begin(quiet) {
    if (mode !== 'intro') return; mode = 'map'; root.classList.remove('is-intro'); root.classList.add('is-map');
    intro.classList.add('out'); intro.setAttribute('inert', ''); setTimeout(() => { intro.hidden = true; }, reduced ? 0 : 800);
    world.removeAttribute('inert'); hud.removeAttribute('inert'); Object.assign(tgt, overview()); slowUntil = performance.now() + 1900;
    if (!quiet) { showHint(); setPose('wave', 0, 2600); say(S().hi, 6500); }
    announce(S().live1); tick(990); need();
  }
  btnGo.addEventListener('click', () => { begin(false); const f = hud.querySelector('[data-zin]'); if (tabNav && f) f.focus(); });

  // ---------- cartão da lenda e voo da câmara
  const cK = card.querySelector('[data-ck]'), cT = card.querySelector('[data-ct]'), cP = card.querySelector('[data-cp]'), cL = card.querySelector('[data-cl]'), cGo = card.querySelector('[data-cgo]'), cPrev = card.querySelector('[data-cprev]'), cNext = card.querySelector('[data-cnext]');
  function fillCard(i) {
    const st = stops[i - 1]; if (!st) return; const e = st.e, o = out(e), X = tx(e);
    cK.textContent = S().ep.replace('{a}', e.n).replace('{b}', EPS.length) + ' · ' + (o ? S().pub : S().soonK);
    cT.textContent = X.t; cP.textContent = o ? placeLine(e) : S().soonlist.replace('{d}', dshort(e)) + ' · ' + placeLine(e);
    cL.textContent = o ? (X.line || '') : (X.teaser || ''); cGo.href = siteLink('#' + e.id); cGo.querySelector('.tx').textContent = o ? S().watch : S().date;
    cPrev.disabled = i <= 1; cNext.disabled = i >= stops.length; card.setAttribute('aria-label', X.t);
  }
  const setHash = (id) => { try { history.replaceState(null, '', id ? '#' + id : location.pathname + location.search); } catch (e) { } };
  function focusStop(i, fromKey) {
    i = clamp(i, 1, stops.length); const st = stops[i - 1], same = mode === 'legend' && activeStop === i; hideLM(); setMenu(false); hideHint();
    mode = 'legend'; activeStop = i; fly = { i, ph: 1 }; fillCard(i); card.hidden = false; void card.offsetWidth; card.classList.add('in'); root.classList.add('is-legend'); root.classList.remove('is-map');
    const sh = shotOf(i);
    if (reduced) { Object.assign(tgt, sh); Object.assign(rig, sh); fly = null; }
    else { tgt.x = st.x; tgt.z = st.z; tgt.p = PT + 2; tgt.h = sh.h; tgt.d = Math.max(rig.d * .96, 380); if (same) { fly = null; Object.assign(tgt, sh); } }
    slowUntil = performance.now() + 2200;
    const o = out(st.e); if (o) { setPose('cheer', 0, 1400); setTimeout(() => { if (activeStop === i && !lmActive) setPose('point', 0, 0); }, 1400); } else setPose('think');
    say(o ? S().stop.replace('{p}', tx(st.e).place || '') : S().fog.replace('{d}', dshort(st.e)), 7000);
    announce(S().live.replace('{a}', st.e.n).replace('{b}', EPS.length).replace('{t}', tx(st.e).t).replace('{p}', placeLine(st.e)));
    setHash(st.e.id); menuList.querySelectorAll('button').forEach(b => b.setAttribute('aria-current', String(+b.dataset.i === i)));
    if (tabNav || fromKey) setTimeout(() => cGo.focus(), 60);
    need();
  }
  function backToMap(refocus) {
    if (mode !== 'legend') return; const i = activeStop; mode = 'map'; activeStop = 0; fly = null; card.classList.remove('in'); setTimeout(() => { if (mode !== 'legend') card.hidden = true; }, reduced ? 0 : 380);
    root.classList.remove('is-legend'); root.classList.add('is-map'); hideLM();
    const o = overview(); tgt.d = Math.max(o.d * .62, 420); tgt.p = PT; tgt.h = 0; slowUntil = performance.now() + 1700;
    setPose('wave', 0, 1800); say(S().bye, 4000); setHash(''); tick(660);
    menuList.querySelectorAll('button').forEach(b => b.setAttribute('aria-current', 'false'));
    if (refocus !== false && tabNav) { const p = pins[i - 1]; setTimeout(() => { (p && p.btn.style.display !== 'none' ? p.btn : menuBtn).focus(); }, 80); }
    need();
  }
  card.querySelector('[data-cback]').addEventListener('click', () => backToMap());
  cPrev.addEventListener('click', () => { tick(700); focusStop(activeStop - 1); }); cNext.addEventListener('click', () => { tick(780); focusStop(activeStop + 1); });
  cGo.addEventListener('click', () => tick(990));
  const fromHash = () => { const id = location.hash.replace('#', ''), i = stops.findIndex(s => s.e.id === id); if (i >= 0) { if (mode === 'intro') begin(true); if (!(mode === 'legend' && activeStop === i + 1)) focusStop(i + 1); } else if (!id && mode === 'legend') backToMap(false); };
  addEventListener('hashchange', fromHash);

  // ---------- vista de cima ou inclinada, zoom, rotação
  const bound = () => { tgt.x = clamp(tgt.x, X0 - 60, -X0 + 60); tgt.z = clamp(tgt.z, Z0 - 60, -Z0 + 60); tgt.d = clamp(tgt.d, 60, 1500); tgt.p = clamp(tgt.p, 26, 86); };
  const pan = (dx, dy) => { const th = tgt.h * D2R, s = tgt.d * .0019, fx = -Math.sin(th), fz = -Math.cos(th), rx = Math.cos(th), rz = -Math.sin(th); tgt.x -= rx * dx * s - fx * dy * s * 1.35; tgt.z -= rz * dx * s - fz * dy * s * 1.35; userMoved = true; bound(); need(); };
  const zoom = (f) => { tgt.d *= f; userMoved = true; bound(); need(); }, rot = (dh) => { tgt.h += dh; userMoved = true; need(); };
  q('[data-zin]').addEventListener('click', () => { tick(900); zoom(.72); }); q('[data-zout]').addEventListener('click', () => { tick(700); zoom(1.38); });
  q('[data-rotl]').addEventListener('click', () => rot(-20)); q('[data-rotr]').addEventListener('click', () => rot(20));
  compass.addEventListener('click', () => { tgt.h = 0; tick(800); need(); });
  btnView.addEventListener('click', () => { tgt.p = tgt.p > 66 ? PT : PTOP; userMoved = true; tick(tgt.p > 66 ? 1000 : 760); need(); });
  btnSnd.addEventListener('click', () => setSound(!snd.on));
  // seletor de idioma: botão com o código atual e uma lista curta com o nome de cada língua
  const langBox = q('[data-langbox]'), langMenu = q('[data-langmenu]');
  function langMenuSet(on) { langMenu.hidden = !on; btnLang.setAttribute('aria-expanded', String(on)); if (on) { (langMenu.querySelector('[aria-current="true"]') || langMenu.querySelector('button')).focus(); } }
  btnLang.addEventListener('click', () => langMenuSet(langMenu.hidden));
  langMenu.addEventListener('click', ev => { const b = ev.target.closest('button[data-l]'); if (!b) return; langMenuSet(false); btnLang.focus(); ctx.setLang(b.dataset.l, ok => { if (ok) { refresh(); tick(900); } }); });
  langBox.addEventListener('keydown', ev => {
    if (langMenu.hidden) return; const bs = [...langMenu.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
    if (ev.key === 'Escape') { ev.stopPropagation(); langMenuSet(false); btnLang.focus(); }
    else if (ev.key === 'ArrowDown') { ev.preventDefault(); bs[(i + 1) % bs.length].focus(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
    else if (ev.key === 'Tab') langMenuSet(false);
  });
  document.addEventListener('pointerdown', ev => { if (!langMenu.hidden && !langBox.contains(ev.target)) langMenuSet(false); });

  // ---------- teclado e rato
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || root.hidden) return;
    if (lmActive) { const b = lmActive.btn; hideLM(); b.focus(); e.stopPropagation(); return; }
    if (menuOn) { setMenu(false, true); e.stopPropagation(); return; }
    if (mode === 'legend') { backToMap(); e.stopPropagation(); }
  }, true);
  stage.addEventListener('keydown', e => {
    if (mode !== 'map' || e.target.closest('input,textarea,[data-menu]')) return;
    const k = e.key, st = 110;
    if (k === 'ArrowLeft') pan(st, 0); else if (k === 'ArrowRight') pan(-st, 0); else if (k === 'ArrowUp') pan(0, st); else if (k === 'ArrowDown') pan(0, -st);
    else if (k === '+' || k === '=') zoom(.8); else if (k === '-' || k === '_') zoom(1.25); else if (k === 'q' || k === 'Q') rot(-15); else if (k === 'e' || k === 'E') rot(15); else return;
    e.preventDefault();
  });
  const pts = new Map(); let drag = null;
  const ui = 'button,a,.mh-card,.mh-menu,.mh-tools,.mh-top,.mh-hint,.vlmc,.vcambox';
  stage.addEventListener('pointerdown', e => { if (mode !== 'map' || e.target.closest(ui)) return; hideHint(); stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { rot: e.shiftKey || e.button === 2 }; root.classList.add('is-drag'); });
  stage.addEventListener('pointermove', e => {
    if (mode !== 'map' || !pts.has(e.pointerId)) return; const o = pts.get(e.pointerId), dx = e.clientX - o[0], dy = e.clientY - o[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size >= 2) { const k = [...pts.values()], dd = Math.hypot(k[0][0] - k[1][0], k[0][1] - k[1][1]); if (stage._pd) { tgt.d *= stage._pd / dd; userMoved = true; bound(); } stage._pd = dd; need(); return; }
    if (drag && drag.rot) { tgt.h += dx * .35; tgt.p -= dy * .25; userMoved = true; bound(); need(); } else pan(dx, dy);
  });
  const up = e => { pts.delete(e.pointerId); stage._pd = 0; if (!pts.size) { drag = null; root.classList.remove('is-drag'); } };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('contextmenu', e => { if (mode === 'map') e.preventDefault(); });
  stage.addEventListener('wheel', e => { if (mode !== 'map' || e.target.closest('.mh-card,.mh-menu,.vlmc')) return; e.preventDefault(); hideHint(); tgt.d *= Math.exp(e.deltaY * .0012); userMoved = true; bound(); need(); }, { passive: false });

  // ---------- cursor em anel (só com rato, sem movimento reduzido)
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduced) {
    let cx = -99, cy = -99, tx2 = -99, ty2 = -99, on = false, cr = 0;
    const loop = () => { cr = 0; cx += (tx2 - cx) * .28; cy += (ty2 - cy) * .28; cur.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`; if (Math.abs(tx2 - cx) > .3 || Math.abs(ty2 - cy) > .3) cr = requestAnimationFrame(loop); };
    stage.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return; const r = stage.getBoundingClientRect(); tx2 = e.clientX - r.left; ty2 = e.clientY - r.top;
      if (!on) { on = true; cx = tx2; cy = ty2; cur.classList.add('on'); }
      cur.classList.toggle('hot', !!e.target.closest('button,a,.vhit')); if (!cr) cr = requestAnimationFrame(loop);
    });
    stage.addEventListener('pointerleave', () => { on = false; cur.classList.remove('on'); });
    stage.addEventListener('pointerdown', () => cur.classList.add('down')); addEventListener('pointerup', () => cur.classList.remove('down'));
  }


  function updateFigs(now) {
    const cx = camera.position;
    for (const f of figs) {
      const gy = f.lift ? ground(f.x, f.z) + f.lift : ground(f.x, f.z);
      const dist = Math.hypot(cx.x - f.x, cx.y - gy, cx.z - f.z);
      const vis = dist >= f.dmin && dist <= f.dmax && (!f.gate || f.gate());
      if (!vis) { if (f.mesh.visible) { f.mesh.visible = false; if (f.shadow) f.shadow.visible = false; f.show = 0 } f.box = null; continue; }
      if (!f.mesh.visible) { f.mesh.visible = true; if (f.shadow) f.shadow.visible = true; f.t0 = now }
      // cresce um pouco quando está longe, para continuar legível, mas sempre assente no mesmo ponto
      let k = 1;
      if (f.minPx) { const px = f.w * f.ar * ppuK / dist; if (px < f.minPx) k = Math.min(f.minPx / px, f.grow); }
      if (f.maxPx) { const mp = (narrow.matches && f.maxPxN) || f.maxPx, px = f.w * k * f.ar * ppuK / dist; if (px > mp) k *= mp / px; }
      const grow = f.t0 ? clamp((now - f.t0) / 240, 0, 1) : 1;
      const w = f.w * k * (.88 + .12 * grow), h = w * f.ar;
      f.mesh.position.set(f.x, gy, f.z);
      f.mesh.scale.set(w, h, 1);
      if (f.face) f.mesh.quaternion.copy(camera.quaternion); else { f.mesh.rotation.set(0, Math.atan2(cx.x - f.x, cx.z - f.z), 0); if (topK > .01) f.mesh.quaternion.slerp(camera.quaternion, topK); }
      f.sc = w;
      if (f.shadow) { f.shadow.position.set(f.x, gy + .35, f.z); f.shadow.scale.set(w * .5, 1, w * .22); }
      if (f.btn) {
        f.mesh.updateMatrixWorld();
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, front = true;
        for (const c of pt4) { tmp.copy(c).applyMatrix4(f.mesh.matrixWorld); const p = project(tmp.x, tmp.y, tmp.z); if (!(p[2] > -1 && p[2] < 1)) front = false; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        if (!front) { f.btn.style.display = 'none'; f.box = null; f.bx = null; }
        else {
          f.bx = (x0 + x1) / 2; f.by = y0; f.bb = y1;
          // recorta ao ecrã; uma figura colada à câmara não pode virar uma zona invisível que tapa tudo
          const cx0 = Math.max(0, x0), cy0 = Math.max(0, y0), cx1 = Math.min(vw, x1), cy1 = Math.min(vh, y1);
          if (cx1 - cx0 < 14 || cy1 - cy0 < 14 || (cx1 - cx0) * (cy1 - cy0) > vw * vh * .3) f.box = null;
          else {
            const mn = narrow.matches ? 44 : 28, bw = Math.max(mn, cx1 - cx0), bh = Math.max(mn, cy1 - cy0);
            f.box = [(cx0 + cx1) / 2 - bw / 2, (cy0 + cy1) / 2 - bh / 2, bw, bh, dist];
          }
        }
      }
    }
  }

  // zonas clicáveis: a mais próxima ganha, as que ficam escondidas por trás deixam de receber cliques
  function placeHits() {
    const list = figs.filter(f => f.btn && f.box).sort((a, b) => a.box[4] - b.box[4]), done = [];
    for (const f of list) {
      const b = f.box; let blocked = false;
      for (const t of done) {
        const ox = Math.min(b[0] + b[2], t[0] + t[2]) - Math.max(b[0], t[0]), oy = Math.min(b[1] + b[3], t[1] + t[3]) - Math.max(b[1], t[1]);
        if (ox <= 0 || oy <= 0) continue;
        // tem de sobrar uma faixa livre de 24 px, senão o alvo fica ambíguo
        const freeX = Math.max(t[0] - b[0], b[0] + b[2] - (t[0] + t[2])), freeY = Math.max(t[1] - b[1], b[1] + b[3] - (t[1] + t[3]));
        if (freeX < 24 && freeY < 24) { blocked = true; break; }
      }
      if (!blocked) { const mx = b[0] + b[2] / 2, my = b[1] + b[3] / 2; for (const o of hudRects) if (mx > o[0] && mx < o[2] && my > o[1] && my < o[3]) { blocked = true; break; } }
      if (blocked) { f.btn.style.display = 'none'; continue; }
      done.push(b);
      f.btn.style.display = ''; f.btn.style.transform = `translate3d(${b[0].toFixed(1)}px,${b[1].toFixed(1)}px,0)`;
      f.btn.style.width = b[2].toFixed(0) + 'px'; f.btn.style.height = b[3].toFixed(0) + 'px';
    }
    for (const f of figs) if (f.btn && !f.box) f.btn.style.display = 'none';
  }

  // retângulos ocupados pelo HUD, para o cartão e as etiquetas não ficarem por baixo dele
  const hudRects = [];
  function measureHud() {
    hudRects.length = 0;
    const sr = stage.getBoundingClientRect();
    if (hud.hasAttribute('inert')) return;
    for (const el of root.querySelectorAll('.mh-top .pill, .mh-tools, .mh-mini, .mh-card.in, .mh-hint.in, .mh-menu:not([hidden]), .vcambox .fig, .vcambox .say')) {
      if (el.hidden) continue; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      hudRects.push([r.left - sr.left, r.top - sr.top, r.right - sr.left, r.bottom - sr.top]);
    }
  }
  // etiquetas: prioridade e colisão, para nunca ficar texto por cima de texto
  const taken = [];
  function updateLabels() {
    taken.length = 0;
    // os controlos do HUD e o miolo das figuras clicáveis contam como ocupados para as etiquetas secundárias
    for (const o of hudRects) taken.push([o[0] - 4, o[1] - 4, o[2] + 4, o[3] + 4]);
    const nHud = taken.length, pinCore = [], lmCore = [];
    for (const L of lms) { const f = L.f; if (f.box && f.btn.style.display !== 'none') { const b = f.box, mx = b[2] * .2, my = b[3] * .12; lmCore.push([b[0] + mx, b[1] + my, b[0] + b[2] - mx, b[1] + b[3] - my]); } }
    for (const p of pins) { const f = p.f; if (f.box && f.btn.style.display !== 'none') { const b = f.box, mx = b[2] * .22; pinCore.push([b[0] + mx, b[1] + b[3] * .05, b[0] + b[2] - mx, b[1] + b[3] * .45]); } }
    const all = [];
    for (const l of labels) {
      const gy = ground(l.x, l.z) + l.lift, s = project(l.x, gy, l.z);
      l.vis = s[2] < 1 && s[3] >= l.dmin && s[3] <= l.dmax && Math.abs(s[0] - vw / 2) < vw * .8 && Math.abs(s[1] - vh / 2) < vh * .8;
      if (!l.vis) { if (l.on) { l.el.style.visibility = 'hidden'; l.on = false } continue; }
      l.sx = s[0]; l.sy = s[1]; l.dist = s[3];
      l.scl = l.el.classList.contains('vreg') ? clamp(1250 / s[3], .6, 1.6) : l.el.classList.contains('vsea') ? clamp(1500 / s[3], .8, 1.9) : clamp(380 / s[3], .8, 1.3);
      all.push(l);
    }
    all.sort((a, b) => (a.pri - b.pri) || (a.dist - b.dist));
    for (const it of all) {
      const isPin = it.el.classList.contains('vpin');
      if (!it.w0 || it.measured !== it.el.textContent) { it.w0 = it.el.offsetWidth || 60; it.h0 = it.el.offsetHeight || 20; it.measured = it.el.textContent; }
      const w = it.w0 * it.scl, h = it.h0 * it.scl;
      const isCap = it.el.classList.contains('vpcap'), isArea = it.el.classList.contains('vreg') || it.el.classList.contains('vsea');
      const cxp = it.sx, cyp = isPin ? it.sy - h / 2 : isCap ? it.sy + 20 * it.scl : it.sy;
      const ov = (r, list, n) => { for (let j = 0; j < (n == null ? list.length : n); j++) { const t = list[j]; if (r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]) return true; } return false; };
      const fits = (dy) => {
        const r = [cxp - w / 2 - 3, cyp + dy - h / 2 - 3, cxp + w / 2 + 3, cyp + dy + h / 2 + 3];
        // inteira dentro do palco (sem cortes nas margens)
        if (r[0] < 6 || r[1] < 6 || r[2] > vw - 6 || r[3] > vh - 6) return null;
        if (it.pri > 0 ? ov(r, taken) : ov(r, taken, nHud)) return null;
        if (isArea && (ov(r, pinCore) || ov(r, lmCore))) return null;
        return r;
      };
      let r = null, dy = 0;
      for (const d of isArea ? [0, -1.15, 1.15] : [0]) { r = fits(d * h); if (r) { dy = d * h; break; } }
      if (!r) { if (it.on) { it.el.style.visibility = 'hidden'; it.on = false } continue; }
      taken.push(r);
      if (!it.on) { it.el.style.visibility = ''; it.on = true }
      const fade = Math.min(it.dmin ? sstep(it.dmin, it.dmin + 110, it.dist) : 1, it.dmax < 1e4 ? 1 - sstep(it.dmax - 110, it.dmax, it.dist) : 1);
      it.el.style.opacity = fade.toFixed(2);
      it.el.style.zIndex = isPin ? 5000 - Math.round(it.dist) : 1500 - Math.round(it.dist / 2);
      it.el.style.transform = `translate3d(${it.sx.toFixed(1)}px,${(it.sy + dy).toFixed(1)}px,0) scale(${it.scl.toFixed(3)}) translate(-50%,${isPin ? '-100%' : '-50%'})`;
    }
    // balão e cartão seguem a figura
    if (!bub.hidden && bubF) {
      if (!bubF.mesh.visible || bubF.bx == null) bub.hidden = true;
      else { const bw = bub.offsetWidth, lim = vw - 12, bx = clamp(bubF.bx, 12 + bw / 2, Math.max(12 + bw / 2, lim - bw / 2)); bub.style.transform = `translate3d(${bx.toFixed(1)}px,${(bubF.by - 8).toFixed(1)}px,0) translate(-50%,-100%)`; bub.style.zIndex = 7000; }
    }
    if (!lmCard.hidden && lmActive) {
      const f = lmActive.f, ay = (f.by + f.bb) / 2;
      // o monumento saiu do ecrã (ou ficou atrás da câmara): o cartão fecha em vez de ficar perdido noutro sítio
      if (!f.mesh.visible || f.bx == null || f.bx < 0 || f.bx > vw || ay < 0 || ay > vh) hideLM();
      else if (narrow.matches) { lmCard.classList.add('sheet'); lmCard.style.transform = ''; }
      else {
        lmCard.classList.remove('sheet');
        const cw = lmCard.offsetWidth, ch = lmCard.offsetHeight, top = 70, bot = vh - 20;
        let x = clamp(f.bx - cw / 2, 12, vw - cw - 12), y = f.by - 14 - ch, below = false;
        if (y < top) { y = f.bb + 14; below = true; if (y + ch > bot) { y = f.by - 14 - ch; below = false; } }
        y = clamp(y, top, Math.max(top, bot - ch));
        // afasta-se dos controlos (lista de regiões, botões, linha do tempo, Camões)
        for (const o of hudRects) {
          if (x < o[2] + 10 && x + cw > o[0] - 10 && y < o[3] + 10 && y + ch > o[1] - 10) {
            const xr = o[2] + 12, xl = o[0] - 12 - cw;
            x = (o[0] + o[2]) / 2 < vw / 2 ? (xr + cw <= vw - 12 ? xr : xl) : (xl >= 12 ? xl : xr);
            x = clamp(x, 12, vw - cw - 12);
          }
        }
        lmCard.classList.toggle('below', below);
        const ax = f.bx - x; lmCard.classList.toggle('noarrow', ax < 18 || ax > cw - 18);
        lmCard.style.setProperty('--ax', clamp(ax, 24, cw - 24).toFixed(0) + 'px');
        lmCard.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      }
    }
  }

  const prj = new V3();
  function project(x, y, z) { prj.set(x, y, z); const d = camera.position.distanceTo(prj); prj.project(camera); return [(prj.x * .5 + .5) * vw, (-prj.y * .5 + .5) * vh, prj.z, d]; }

  // ---------- desenho
  function need() { if (!raf && running) raf = requestAnimationFrame(frame); }
  function measure() {
    vw = stage.clientWidth || innerWidth; vh = stage.clientHeight || innerHeight;
    dpr = dprFor(vw, vh); renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); camera.aspect = vw / vh; camera.updateProjectionMatrix();
    pathU.uRes.value.set(vw * dpr / 2, vh * dpr / 2); pathU.uDpr.value = dpr; pathU.uW.value = 10 * dpr;
    if (!started) { const c = introCam(); Object.assign(tgt, c); Object.assign(rig, c, { d: c.d * 1.35 }); }
    else if (mode === 'intro') Object.assign(tgt, introCam());
    else if (mode === 'map' && !userMoved) Object.assign(tgt, overview());
    need();
  }
  function frame(now) {
    raf = 0; if (!running) return;
    const dt = Math.min(60, now - (last || now)); last = now; const tsec = now / 1000;
    if (mode === 'intro' && !reduced) { const c = introCam(); tgt.h = 7 * Math.sin(tsec * .13); tgt.x = 9 * Math.sin(tsec * .09 + 1); tgt.z = c.z + 6 * Math.cos(tsec * .07); }
    // voo em duas fases: primeiro desliza até à lenda, depois desce
    if (fly) {
      const st = stops[fly.i - 1];
      if (fly.ph === 1 && Math.hypot(rig.x - st.x, rig.z - st.z) < 34) { fly.ph = 2; Object.assign(tgt, shotOf(fly.i)); }
      else if (fly.ph === 2 && Math.abs(rig.d - tgt.d) < 3) fly = null;
    }
    const tau = now < slowUntil ? (fly && fly.ph === 1 ? 300 : 260) : 150;
    const k = reduced || !started ? 1 : 1 - Math.exp(-dt / tau); started = true;
    if (pathMat) {
      const L = Math.max(1, stops.length - 1), want = lastOut > 1 ? (lastOut - 1) / L : 0;
      pathProg += (want - pathProg) * k; pathU.uProg.value = pathProg + 1e-4;
      pathU.uPPU.value = (vh * dpr) / (2 * Math.tan(FOV * D2R / 2) * Math.max(1, rig.d));
    }
    let moving = mode === 'intro' && !reduced;
    for (const key of ['x', 'z', 'd', 'p', 'h']) { const dv = tgt[key] - rig[key]; if (Math.abs(dv) > (key === 'd' ? .3 : .02)) { rig[key] += dv * k; moving = true } else rig[key] = tgt[key]; }
    const ph = rig.p * D2R, th = rig.h * D2R, gy = ground(rig.x, rig.z);
    camera.position.set(rig.x + Math.sin(th) * Math.cos(ph) * rig.d, gy + Math.sin(ph) * rig.d, rig.z + Math.cos(th) * Math.cos(ph) * rig.d);
    camera.lookAt(rig.x, gy, rig.z);
    { // o cartão da lenda ocupa um lado do ecrã: a câmara desloca o alvo para o lado livre
      const open = mode === 'legend', wx = open && !narrow.matches ? -vw * .17 : 0, wy = open && narrow.matches ? vh * .12 : 0;
      shX += (wx - shX) * k; shY += (wy - shY) * k;
      if (Math.abs(wx - shX) > .5 || Math.abs(wy - shY) > .5) moving = true;
      if (Math.abs(shX) < .5 && Math.abs(shY) < .5) { if (camera.view && camera.view.enabled) camera.clearViewOffset(); }
      else camera.setViewOffset(vw, vh, shX, shY, vw, vh);
    }
    camera.updateMatrixWorld();
    topK = sstep(54, 70, rig.p);
    uni.uCam.value.copy(camera.position); uni.uTime.value = now / 1000;
    ppuK = vh / (2 * Math.tan(FOV * D2R / 2));
    cl.forEach((c, i) => { if (!reduced) { c.x += c.vx * dt / 1000; if (c.x > 520) c.x = -520; if (c.x < -520) c.x = 520; } clouds[i].set(c.x, c.z, 34 + c.w * .4, .7); });
    ships.forEach(s => { if (!reduced) s.t = (s.t + s.sp * dt / 1000) % 2; const u = s.t < 1 ? s.t : 2 - s.t; s.f.x = lerp(s.a[0], s.b[0], u); s.f.z = lerp(s.a[1], s.b[1], u) + Math.sin(tsec * .9 + s.w) * .5; });
    updateGulls(now); updateRings(now);
    // Camões reage no seu quadro
    if (cam.hold && now > cam.hold) { cam.hold = 0; setPose(mode === 'legend' ? (out(stops[activeStop - 1].e) ? 'point' : 'think') : 'idle'); }
    if (!reduced && mode === 'map' && !lmActive && now - cam.lastAct > 14000 && cam.pose !== 'write') setPose('write');
    updateFigs(now);
    if (!(frames % 3)) {
      const r = regionAt(rig.x, rig.z); if (r !== lastReg) { lastReg = r; uni.uActive.value = r; }
      compass.firstElementChild.style.transform = `rotate(${(-rig.h).toFixed(1)}deg)`; drawMini();
      const top = tgt.p > 66; if (btnView.getAttribute('aria-pressed') !== String(top)) btnView.setAttribute('aria-pressed', String(top));
    }
    measureHud();
    root.classList.toggle('vg-sheet', !lmCard.hidden);
    renderer.render(scene, camera); placeHits(); updateLabels();
    frames++; if (!fpsT) fpsT = now;
    if (now - fpsT > 2500) { const fps = frames / ((now - fpsT) / 1000); if (fps < 26 && dpr > 1) { dprDrop += .5; dpr = dprFor(vw, vh); renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); pathU.uRes.value.set(vw * dpr / 2, vh * dpr / 2); pathU.uDpr.value = dpr; pathU.uW.value = 10 * dpr; } frames = 0; fpsT = now; }
    if (running) { if (moving) raf = requestAnimationFrame(frame); else setTimeout(() => { if (running && !raf) raf = requestAnimationFrame(frame) }, reduced ? 400 : 33); }
  }

  // ---------- ligação à página
  addEventListener('keydown', e => { if (e.key === 'Tab') { tabNav = true; need(); } }, true);
  addEventListener('pointerdown', () => { tabNav = false; }, true);
  new ResizeObserver(() => measure()).observe(stage);
  new IntersectionObserver(es => { inView = es.some(e => e.isIntersecting); running = inView && !document.hidden; if (running) { last = 0; need(); } }, { rootMargin: '10% 0px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { running = inView && !document.hidden; if (running) { last = 0; need(); } });
  function refresh() {
    const lg = lang(), T = S(); document.documentElement.lang = LG().locale; document.title = 'Camões Conta | ' + T.brand;
    root.querySelectorAll('[data-k]').forEach(el => { el.textContent = T[el.dataset.k] || ''; });
    root.querySelectorAll('[data-ka]').forEach(el => { el.setAttribute('aria-label', T[el.dataset.ka] || ''); });
    root.querySelectorAll('[data-kt]').forEach(el => { el.setAttribute('title', T[el.dataset.kt] || ''); });
    root.querySelectorAll('[data-back],[data-back2]').forEach(a => { a.href = siteLink('#mapa'); }); btnLang.querySelector('span').textContent = LG().short; btnLang.setAttribute('aria-label', T.langAria);
    langMenu.innerHTML = ctx.langs().map(L => `<li><button type="button" data-l="${L.code}" lang="${L.code}"${L.code === lg ? ' aria-current="true"' : ''}>${L.name}<b>${L.short}</b></button></li>`).join('');
    menuBtn.setAttribute('aria-label', menuOn ? T.menuClose : T.menuOpen); buildH1(); buildMenu();
    tip.querySelector('.tx').textContent = touchUI() ? T.hintT : T.hint; btnSnd.setAttribute('aria-label', snd.on ? T.soundOff : T.soundOn); btnSnd.setAttribute('title', snd.on ? T.soundOff : T.soundOn);
    ocL.el.innerHTML = `<span>${T.ocean}</span>`; esL.el.innerHTML = `<span>${T.spain}</span>`; ocL.w0 = esL.w0 = 0;
    pins.forEach((p, i) => { const e = stops[i].e; p.btn.setAttribute('aria-label', T.ep.replace('{a}', e.n).replace('{b}', EPS.length) + ': ' + tx(e).t + (out(e) ? '' : ', ' + T.soonlist.replace('{d}', dshort(e)))); const c = p.cap.el.querySelector('span'); if (c) c.textContent = out(e) ? tx(e).place || '' : T.soonlist.replace('{d}', dshort(e)); p.cap.w0 = 0; });
    lms.forEach(L => { const t = lmT(L.m, lg); L.btn.setAttribute('aria-label', t[0]); L.lbl.textContent = t[0]; });
    crit.forEach(c => c.f.btn.setAttribute('aria-label', T[c.say]));
    stage.setAttribute('aria-label', T.stage); lmCard.querySelector('.x').setAttribute('aria-label', T.close); if (lmActive) showLM(lmActive);
    if (activeStop) fillCard(activeStop);
    q('[data-list]').innerHTML = EPS.map(e => { const o = out(e), X = tx(e); return `<li><a href="${siteLink('#' + e.id)}">${ROM[e.n] || e.n}. ${X.t}</a> <span>${o ? placeLine(e) : T.soonlist.replace('{d}', dshort(e))}</span></li>`; }).join('');
    q('[data-lm-list]').innerHTML = LM.map(m => { const t = lmT(m, lg); return `<li><b>${t[0]}.</b> ${t[1]}</li>`; }).join('');
    need();
  }
  ctx.onRefresh = refresh;
  ctx.dbg = { renderer, figs, labels, pins, rig, tgt, cam, stops, camera, lms, rings, gulls, begin, focusStop, backToMap, setMenu, get mode() { return mode }, get activeStop() { return activeStop }, get dpr() { return dpr }, get snd() { return snd } };
  world.setAttribute('inert', ''); hud.setAttribute('inert', ''); root.classList.add('is-intro');
  refresh(); measure(); setPose('idle');
  announce(S().live0);
  root.classList.add('vg-ready');
  fromHash();
  return { measure, dispose() { running = false; renderer.dispose() } };
}
