import{b as pe,c as st,d as ze,e as We}from"./shared-UXFDSTXD.js";var c=pe(st()),p=pe(ze()),ge={current:()=>"preview",hasRestrictions:()=>!1,canvas:"canvas",export:"export",preview:"preview",thumbnail:"thumbnail"},we={tiltMax:10,follow:6,glitter:35,glitterSize:3,sweepMs:900,cardLight:"#D8D2CA",cardMid:"#B0ACD7",cardDark:"#9B97B1",cardRadius:15,shadowOpacity:55,grain:0,vignette:0,hover:100},Ve={into:{},out:{hover:"advanced"}},at={advanced:we};function ct(n){var e,m,u,g;let o={...n};for(let[v,i]of Object.entries(Ve.into))o[v]=(u=(e=n==null?void 0:n[i])==null?void 0:e[v])!=null?u:(m=at[i])==null?void 0:m[v];for(let[v,i]of Object.entries(Ve.out))o[v]!==void 0&&(o[i]={...(g=o[i])!=null?g:{},[v]:o[v]});return o}var R=480,T=340,F=392,L=250,z=(R-F)/2,W=(T-L)/2,lt=`url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`,Z=n=>Math.min(1,Math.max(0,n)),E=(n,o,e)=>Math.min(e,Math.max(o,n)),qe=(n,o,e)=>n+(o-n)*e;function be(n,o){let e=/^#?([0-9a-f]{6})$/i.exec(String(n!=null?n:"").trim());if(!e)return o;let m=parseInt(e[1],16);return[(m>>16&255)/255,(m>>8&255)/255,(m&255)/255]}var ut=`
attribute vec2 aPos;
varying vec2 vUv;
void main() {
    vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
    gl_Position = vec4(aPos, 0.0, 1.0);
}`,ft=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex;
uniform float uHasTex;
uniform vec2 uCover;
uniform vec2 uShift;
uniform vec2 uRes;
uniform vec2 uBuf;
uniform vec2 uOrigin;
uniform vec2 uPx;
uniform mat3 uRot;
uniform float uDip;
uniform float uRadius;
uniform vec2 uLight;
uniform vec2 uTilt;
uniform float uTime;
uniform float uFoil;
uniform float uMetal;
uniform float uGlitter;
uniform float uGlitterSize;
uniform float uSweep;
uniform vec3 uBaseA;
uniform vec3 uBaseB;
uniform vec3 uBaseC;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 spectrum(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }

// Stage point (design px) -> point on the tilted card, design px from its centre. This is
// CSS perspective(1000px) rotateX rotateY scale() about the card's centre, run backwards:
// tilting in the shader samples the image once, at screen resolution, instead of having
// the browser resample a flat canvas through a 3D transform (which blurred it).
vec2 toCard(vec2 sp) {
    vec2 q = sp - vec2(${R/2}.0, ${T/2}.0);
    vec3 n = uRot[2];
    float t = n.z * 1000.0 / (n.z * 1000.0 - n.x * q.x - n.y * q.y);
    return (vec3(q * t, 1000.0 - 1000.0 * t) * uRot).xy / uDip;
}
float cardDist(vec2 lp) {
    vec2 b = abs(lp) - vec2(${F/2}.0, ${L/2}.0) + uRadius;
    return length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - uRadius;
}

void main() {
    vec2 sp = uOrigin + vec2(gl_FragCoord.x, uBuf.y - gl_FragCoord.y) * uPx;
    vec2 lp = toCard(sp);
    // Edge distance in screen px, so the rounded edge gets one even pixel of anti-aliasing
    // all the way round, at any tilt and any scale
    float cd = cardDist(lp);
    float ddx = cardDist(toCard(sp + vec2(uPx.x, 0.0))) - cd;
    float ddy = cardDist(toCard(sp + vec2(0.0, uPx.y))) - cd;
    float ds = cd / max(1e-5, length(vec2(ddx, ddy)));
    float cover = clamp(0.5 - ds, 0.0, 1.0);

    vec2 uv = lp / vec2(${F}.0, ${L}.0) + 0.5;
    vec2 p = uv * uRes;

    // The print: the image, or a plain metal gradient while it loads or when there is none
    vec3 img;
    float g = uv.x * 0.7 + uv.y * 0.3;
    // slight negative LOD bias keeps the mipmapped photo crisp when the card is drawn small
    if (uHasTex > 0.5) img = texture2D(uTex, (uv - 0.5) * uCover + 0.5 + uShift, -0.5).rgb;
    else img = g < 0.5 ? mix(uBaseA, uBaseB, g * 2.0) : mix(uBaseB, uBaseC, g * 2.0 - 1.0);
    float lum = dot(img, vec3(0.299, 0.587, 0.114));

    // Brushed grain: fine streaks running the length of the card
    float brush = noise(vec2(p.x * 0.012, p.y * 0.9)) * 0.65 + noise(vec2(p.x * 0.05, p.y * 2.3)) * 0.35;

    // Metal: pull the print toward a cool chrome and let the grain show through
    vec3 chrome = vec3(lum) * vec3(0.93, 0.96, 1.02);
    vec3 col = mix(img, chrome * 1.08, uMetal * 0.45);
    col *= 1.0 + (brush - 0.5) * 0.22 * uMetal;

    // Holographic band: a rainbow that slides across as the light moves
    vec2 dir = normalize(vec2(0.82, 0.57));
    float along = dot(uv - 0.5, dir) - (uLight.x - 0.5) * 0.9 - (uLight.y - 0.5) * 0.45;
    float band = exp(-along * along * 9.0);
    float hue = along * 2.2 + lum * 0.45 + (noise(uv * vec2(4.0, 9.0)) - 0.5) * 0.3 + uTime * 0.02;
    // fine diffraction grating ripples the hue, the way pressed foil splits light
    hue += sin(dot(p, vec2(0.11, 0.07)) + uLight.x * 6.0) * 0.08 * band;
    vec3 rainbow = spectrum(hue);
    float holo = uFoil * (0.18 + 0.82 * band) * (0.45 + 0.55 * lum);
    col = 1.0 - (1.0 - col) * (1.0 - rainbow * holo * 0.75);
    col = mix(col, col * (0.6 + rainbow * 0.8), holo * 0.35);

    // Specular: a horizontal streak of light under the pointer, broken up by the grain
    vec2 d = (uv - uLight) * vec2(uRes.x / uRes.y, 1.0);
    float spec = exp(-(d.x * d.x * 1.6 + d.y * d.y * 26.0));
    col = 1.0 - (1.0 - col) * (1.0 - spec * (0.65 + 0.7 * brush) * uMetal * 0.5);

    // Glitter: tiny facets, each catching the light at its own angle
    vec2 gp = p / max(1.0, uGlitterSize);
    vec2 cell = floor(gp);
    float r = hash(cell);
    float facet = hash(cell + 17.31) * 6.28318;
    float catchLight = cos(facet - (uTilt.x * 2.6 + uTilt.y * 1.9 + uTime * 0.15));
    float dot2 = smoothstep(0.5, 0.1, length(fract(gp) - 0.5));
    float sparkle = pow(max(0.0, catchLight), 80.0) * step(0.86, r) * dot2;
    col += sparkle * uGlitter * (0.25 + band) * mix(vec3(1.0), spectrum(r * 3.0), 0.5);

    // Press: one bright pass of foil across the card
    if (uSweep > 0.0 && uSweep < 1.0) {
        float sp = (uv.x + uv.y * 0.35) - mix(-0.4, 1.75, uSweep);
        col += exp(-sp * sp * 90.0) * (0.2 + 0.45 * spectrum(uv.x * 1.5 + uSweep));
    }

    // Slight falloff toward the edges
    vec2 e = abs(uv - 0.5) * 2.0;
    col *= 1.0 - 0.12 * pow(max(e.x, e.y), 6.0);

    // Rim: one even hairline all the way round (1 design px, never thinner than a pixel)
    float rimPx = max(1.0, 1.0 / uPx.x);
    col = mix(col, vec3(1.0), 0.35 * clamp(ds + rimPx + 0.5, 0.0, 1.0));

    gl_FragColor = vec4(clamp(col, 0.0, 1.0) * cover, cover);
}`;function dt(n){let o={antialias:!1,premultipliedAlpha:!0,powerPreference:"low-power"},e=n.getContext("webgl2",o)||n.getContext("webgl",o);if(!e)return null;let m=typeof WebGL2RenderingContext!="undefined"&&e instanceof WebGL2RenderingContext,u=(r,C)=>{let w=e.createShader(r);return w?(e.shaderSource(w,C),e.compileShader(w),e.getShaderParameter(w,e.COMPILE_STATUS)?w:(e.deleteShader(w),null)):null},g=u(e.VERTEX_SHADER,ut),v=u(e.FRAGMENT_SHADER,ft),i=e.createProgram();if(!g||!v||!i||(e.attachShader(i,g),e.attachShader(i,v),e.linkProgram(i),!e.getProgramParameter(i,e.LINK_STATUS)))return null;e.useProgram(i);let M=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,M),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW);let x=e.getAttribLocation(i,"aPos");e.enableVertexAttribArray(x),e.vertexAttribPointer(x,2,e.FLOAT,!1,0,0);let S=e.createTexture();e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,S),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texImage2D(e.TEXTURE_2D,0,e.RGB,1,1,0,e.RGB,e.UNSIGNED_BYTE,new Uint8Array([0,0,0]));let P={},s=r=>r in P?P[r]:P[r]=e.getUniformLocation(i,r);return e.uniform1i(s("uTex"),0),{lost:()=>e.isContextLost(),setImage(r){try{return e.bindTexture(e.TEXTURE_2D,S),e.texImage2D(e.TEXTURE_2D,0,e.RGB,e.RGB,e.UNSIGNED_BYTE,r),m&&(e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR)),e.getError()===e.NO_ERROR}catch{return!1}},draw(r){e.viewport(0,0,r.bw,r.bh),e.uniform2f(s("uBuf"),r.bw,r.bh),e.uniform2f(s("uOrigin"),r.origin[0],r.origin[1]),e.uniform2f(s("uPx"),r.px[0],r.px[1]),e.uniformMatrix3fv(s("uRot"),!1,r.rot),e.uniform1f(s("uDip"),r.dip),e.uniform1f(s("uRadius"),r.radius),e.uniform1f(s("uHasTex"),r.hasTex?1:0),e.uniform2f(s("uCover"),r.cover[0],r.cover[1]),e.uniform2f(s("uShift"),r.shift[0],r.shift[1]),e.uniform2f(s("uRes"),r.w,r.h),e.uniform2f(s("uLight"),r.light[0],r.light[1]),e.uniform2f(s("uTilt"),r.tilt[0],r.tilt[1]),e.uniform1f(s("uTime"),r.time),e.uniform1f(s("uFoil"),r.foil),e.uniform1f(s("uMetal"),r.metal),e.uniform1f(s("uGlitter"),r.glitter),e.uniform1f(s("uGlitterSize"),r.glitterSize),e.uniform1f(s("uSweep"),r.sweep),e.uniform3fv(s("uBaseA"),r.base[0]),e.uniform3fv(s("uBaseB"),r.base[1]),e.uniform3fv(s("uBaseC"),r.base[2]),e.drawArrays(e.TRIANGLE_STRIP,0,4)},dispose(){e.deleteTexture(S),e.deleteBuffer(M),e.deleteProgram(i),e.deleteShader(g),e.deleteShader(v)}}}function mt(n){let o=n.offsetWidth||R,e=n.offsetHeight||T,m={w:o,h:e,vx:0,vy:0,vw:o,vh:e},u=n.parentElement;if(u&&u.offsetWidth>0&&u.offsetHeight>0&&(u.offsetWidth<o-1||u.offsetHeight<e-1)){let g=n.offsetLeft,v=n.offsetTop;n.offsetParent!==u&&(g=n.offsetLeft-u.offsetLeft,v=n.offsetTop-u.offsetTop);let i=Math.max(0,-g),M=Math.max(0,-v),x=Math.min(o,u.offsetWidth-g),S=Math.min(e,u.offsetHeight-v);x-i>10&&S-M>10&&(m.vx=i,m.vy=M,m.vw=x-i,m.vh=S-M)}return m}var xe=(n,o)=>Math.min(n.vw/R,n.vh/T)*(E(o,10,100)/100);function je(n,o){let e=n.vx+n.vw/2-R*o/2,m=n.vy+n.vh/2-T*o/2,u=Math.round(e),g=Math.round(m);return{left:u,top:g,w:Math.max(1,Math.round(R*o)),h:Math.max(1,Math.round(T*o)),ox:(u-e)/o,oy:(g-m)/o}}var ht=typeof window!="undefined"?c.useLayoutEffect:c.useEffect;function V(n){var Me,Ae;n=ct(n);let{background:o="#000000",image:e={alt:"Abstract waves in violet, orange and cyan",src:"https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80"},offsetX:m=0,offsetY:u=0,scale:g=85,style:v}=n,i={...we,...(Me=n.advanced)!=null?Me:{}},M=(0,c.useRef)(n);M.current=n;let x=(0,c.useRef)(null),S=(0,c.useRef)(null),P=(0,c.useRef)(null),s=(0,c.useRef)(null),r=(0,c.useRef)(null),C=(0,c.useRef)(null),w=(0,c.useRef)(null),ye={w:R,h:T,vx:0,vy:0,vw:R,vh:T},ee=(0,c.useRef)(ye),[B,Ue]=(0,c.useState)(ye),k=(0,c.useRef)({x:0,y:0,inside:!1}),te=(0,c.useRef)(!1),[q,ne]=(0,c.useState)(!1),Ee=(0,c.useRef)(!1);Ee.current=q;let H=typeof e=="string"?e||void 0:(e==null?void 0:e.src)||void 0,Re=(0,c.useRef)({el:null,version:0});ht(()=>{let a=x.current;if(!a)return;let y=()=>{let f=mt(a);ee.current=f,Ue(h=>h.w===f.w&&h.h===f.h&&h.vx===f.vx&&h.vy===f.vy&&h.vw===f.vw&&h.vh===f.vh?h:f)};y();let b=new ResizeObserver(y);return b.observe(a),a.parentElement&&b.observe(a.parentElement),()=>b.disconnect()},[]),(0,c.useEffect)(()=>{let a=Re.current;if(a.el=null,a.version++,!H)return;let y=!0,b=new Image;return b.crossOrigin="anonymous",b.decoding="async",b.onload=()=>{y&&(a.el=b,a.version++)},b.onerror=()=>{y&&ne(!0)},b.src=H,()=>{y=!1}},[H]),(0,c.useEffect)(()=>{let a=S.current;if(!a)return;let y=d=>{var $;let l=ee.current,_=xe(l,($=M.current.scale)!=null?$:100),O=l.vx+l.vw/2,N=l.vy+l.vh/2;return{x:(d.offsetX-O)/_+R/2,y:(d.offsetY-N)/_+T/2}},b=(d,l)=>d>=z&&d<=z+F&&l>=W&&l<=W+L,f=d=>{let l=y(d);k.current.x=l.x,k.current.y=l.y,k.current.inside=!0,a.style.cursor=b(l.x,l.y)?"pointer":"default"},h=()=>{k.current.inside=!1},t=d=>{let l=y(d);b(l.x,l.y)&&(te.current=!0)};return a.addEventListener("pointermove",f),a.addEventListener("pointerenter",f),a.addEventListener("pointerleave",h),a.addEventListener("pointerdown",t),()=>{a.removeEventListener("pointermove",f),a.removeEventListener("pointerenter",f),a.removeEventListener("pointerleave",h),a.removeEventListener("pointerdown",t)}},[]),(0,c.useEffect)(()=>{let a=ge.current(),y=a===ge.thumbnail||a===ge.export,b=typeof window!="undefined"&&!!window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches,f=P.current,h=f?dt(f):null;h||ne(!0);let t={t:0,over:0,lx:.62,ly:.38,tiltX:0,tiltY:0,sweep:-1,press:-1,version:-1,hasTex:!1,iw:1,ih:1},d=new Float32Array(9),l=0,_=-1,O=!0,N=U=>{var He,Oe,Ne,$e,Ye;if(!O){l=0;return}l=requestAnimationFrame(N);let Y=_<0?0:Math.min(1/20,(U-_)/1e3);_=U;let D=M.current,A={...we,...(He=D.advanced)!=null?He:{}},I=y||b,Se=Math.max(0,A.hover/50),re=Y===0?1:1-Math.exp(-Math.max(1,A.follow)*Y);I||(t.t+=Y*(Math.max(0,(Oe=D.speed)!=null?Oe:50)/50)),te.current&&(te.current=!1,I||(t.sweep=0,t.press=0)),t.sweep>=0&&(t.sweep+=Y/Math.max(.1,A.sweepMs/1e3),t.sweep>=1&&(t.sweep=-1));let K=0;t.press>=0&&(t.press+=Y,K=Math.sin(Math.PI*Math.min(1,t.press/.35)),t.press>=.35&&(t.press=-1));let oe=k.current;t.over+=((oe.inside&&!I?1:0)-t.over)*re;let ie=t.over*Math.min(1,Se),Qe=I?.62:.5+.36*Math.sin(t.t*.55),Ze=I?.38:.5+.26*Math.sin(t.t*.83+1.2),et=E((oe.x-z)/F,-.3,1.3),tt=E((oe.y-W)/L,-.3,1.3);t.lx+=(qe(Qe,et,ie)-t.lx)*re,t.ly+=(qe(Ze,tt,ie)-t.ly)*re;let Fe=E((t.lx-.5)*2,-1,1),_e=E((t.ly-.5)*2,-1,1),De=I?0:A.tiltMax*(.45+.55*ie*Se);t.tiltY=Fe*De,t.tiltX=-_e*De;let Pe=s.current;Pe&&(Pe.style.transform=`perspective(1000px) rotateX(${t.tiltX.toFixed(3)}deg) rotateY(${t.tiltY.toFixed(3)}deg) scale(${(1-.035*K).toFixed(4)})`),r.current&&(r.current.style.transform=`translate(${(-t.tiltY*1.4).toFixed(2)}px, ${(t.tiltX*.8+18-K*6).toFixed(2)}px)`);let Ce=Z(((Ne=D.foilStrength)!=null?Ne:70)/100),Be=Z((($e=D.metal)!=null?$e:60)/100);if(Ee.current||!h||h.lost()){C.current&&(C.current.style.opacity=String((Ce*.6).toFixed(3)),C.current.style.backgroundPosition=`${(t.lx*100).toFixed(1)}% ${(t.ly*100).toFixed(1)}%`),w.current&&(w.current.style.opacity=String((.25+.5*Be).toFixed(3)),w.current.style.background=`radial-gradient(ellipse 45% 18% at ${(t.lx*100).toFixed(1)}% ${(t.ly*100).toFixed(1)}%, rgba(255,255,255,0.75), rgba(255,255,255,0))`);return}let se=ee.current,ae=xe(se,(Ye=D.scale)!=null?Ye:100),G=je(se,ae),nt=x.current?E(x.current.getBoundingClientRect().width/se.w,1,2):1,Ie=Math.min(2,window.devicePixelRatio||1)*nt,J=Math.max(1,Math.round(G.w*Ie)),Q=Math.max(1,Math.round(G.h*Ie));(f.width!==J||f.height!==Q)&&(f.width=J,f.height=Q);let Ge=G.w/ae/J,rt=G.h/ae/Q,ce=1/Ge,Xe=t.tiltX*Math.PI/180,ke=t.tiltY*Math.PI/180,le=Math.cos(Xe),ue=Math.sin(Xe),fe=Math.cos(ke),de=Math.sin(ke);d[0]=fe,d[1]=ue*de,d[2]=-le*de,d[3]=0,d[4]=le,d[5]=ue,d[6]=de,d[7]=-ue*fe,d[8]=le*fe;let X=Re.current;X.version!==t.version&&(t.version=X.version,t.hasTex=!1,X.el&&(h.setImage(X.el)?(t.hasTex=!0,t.iw=X.el.naturalWidth||1,t.ih=X.el.naturalHeight||1):ne(!0)));let me=t.iw/t.ih,he=F/L,ve=me>he?[he/me,1]:[1,me/he],ot=E(Number(D.offsetX)||0,-50,50)/100,it=E(Number(D.offsetY)||0,-50,50)/100;h.draw({w:F*ce,h:L*ce,bw:J,bh:Q,origin:[G.ox,G.oy],px:[Ge,rt],rot:d,dip:1-.035*K,radius:E(A.cardRadius,0,L/2),hasTex:t.hasTex,cover:ve,shift:[ot*(1-ve[0]),it*(1-ve[1])],light:[t.lx,t.ly],tilt:[Fe,_e],time:t.t,foil:Ce,metal:Be,glitter:Z(A.glitter/100)*1.4,glitterSize:Math.max(1,A.glitterSize*ce),sweep:t.sweep,base:[be(A.cardLight,[.85,.82,.79]),be(A.cardMid,[.69,.67,.84]),be(A.cardDark,[.61,.59,.69])]})},$=new IntersectionObserver(([U])=>{O=U.isIntersecting,O&&!l&&(_=-1,l=requestAnimationFrame(N))}),Le=x.current;return Le&&$.observe(Le),N(performance.now()),()=>{cancelAnimationFrame(l),$.disconnect(),h==null||h.dispose()}},[]);let Te=xe(B,g),j=je(B,Te),Ke=B.vx+B.vw/2,Je=B.vy+B.vh/2;return(0,p.jsxs)("div",{ref:x,style:{minWidth:R,minHeight:T,position:"relative",width:"100%",height:"100%",...v,overflow:"hidden",background:o,isolation:"isolate",userSelect:"none"},children:[(0,p.jsxs)("div",{style:{position:"absolute",left:Ke,top:Je,width:R,height:T,transform:`translate(-50%, -50%) scale(${Te})`,transformOrigin:"50% 50%"},children:[(0,p.jsx)("div",{ref:r,style:{position:"absolute",left:z+24,top:W+20,width:F-48,height:L-30,borderRadius:i.cardRadius*2,background:`rgba(0,0,0,${Z(i.shadowOpacity/100)})`,filter:"blur(22px)",transform:"translate(0, 18px)"}}),(0,p.jsxs)("div",{ref:s,style:{position:"absolute",left:z,top:W,width:F,height:L,borderRadius:i.cardRadius,overflow:"hidden",background:i.cardMid,display:q?"block":"none"},children:[q&&(0,p.jsxs)(p.Fragment,{children:[H&&(0,p.jsx)("img",{src:H,alt:typeof e=="object"&&(Ae=e==null?void 0:e.alt)!=null?Ae:"",draggable:!1,style:{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",objectPosition:`${50+E(m,-50,50)}% ${50+E(u,-50,50)}%`,filter:"saturate(0.75) contrast(1.05)",display:"block"}}),(0,p.jsx)("div",{ref:C,style:{position:"absolute",inset:0,background:"linear-gradient(125deg, #FA96E1 0%, #B48CFF 18%, #82AFFF 32%, #82E8F0 46%, #AAF0AA 60%, #F8ECA0 74%, #FFC8D7 88%, #FA96E1 100%)",backgroundSize:"300% 300%",mixBlendMode:"screen",pointerEvents:"none"}}),(0,p.jsx)("div",{ref:w,style:{position:"absolute",inset:0,pointerEvents:"none"}})]}),(0,p.jsx)("div",{style:{position:"absolute",inset:0,borderRadius:i.cardRadius,boxShadow:"inset 0 0 0 1px rgba(255,255,255,0.35)",pointerEvents:"none"}})]})]}),(0,p.jsx)("canvas",{ref:P,style:{position:"absolute",left:j.left,top:j.top,width:j.w,height:j.h,display:q?"none":"block",pointerEvents:"none"}}),i.grain>0&&(0,p.jsx)("div",{style:{position:"absolute",inset:0,backgroundImage:lt,opacity:i.grain/100*.5,mixBlendMode:"overlay",pointerEvents:"none"}}),i.vignette>0&&(0,p.jsx)("div",{style:{position:"absolute",inset:0,background:`radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,${i.vignette/100}) 100%)`,pointerEvents:"none"}}),(0,p.jsx)("div",{ref:S,style:{position:"absolute",inset:0,zIndex:10}})]})}V.defaultProps={...V.defaultProps,scale:70};var bt=(n,o)=>We(V,n,o);export{bt as mount};
