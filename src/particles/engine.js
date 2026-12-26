/* Lõi hạt WebGL2, viết tay, không thư viện.
   1. Chuyển động tính trên GPU (transform feedback): lò xo + luồng xoáy + khởi hành lệch nhau.
   2. Ánh sáng cộng dồn trong bộ đệm HDR, có vùng nét và vùng mờ như ống kính.
   3. Vệt mờ, quầng sáng, rồi hoà vào trang: trên khối đen hạt là ánh sáng,
      trên nền giấy cùng những hạt đó là bột màu vàng và xám. */
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n';
/* Dùng chung cho cả tính toán lẫn vẽ: hạt thứ n đang ở đâu trên đường từ hình A sang hình B */
const PHASE = `uniform sampler2DArray T;uniform int wide,A,B,mA,mB;uniform float tt,span;
uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
float R(uint k){return float(pcg(uint(gl_VertexID)*5u+k)&0xffffffu)/16777215.;}
vec4 at(int layer){return texelFetch(T,ivec3(gl_VertexID%wide,gl_VertexID/wide,layer),0);}
/* chuyến đi (trek.js): trek 1 = đi, 2 = đi ngược lại; bring: đưa hình cũ về đúng chỗ của nó trong khung nhìn mới */
uniform int trek;uniform vec4 sweep;uniform vec2 pace;uniform mat4 bring;
float turnOf(){vec4 p=at(trek==2?A:B);float f=clamp(pace.y>0.?length(p.xy)*pace.y:dot(p.xyz,sweep.xyz)+sweep.w,0.,1.);return trek==2?1.-f:f;}
float phase(){return clamp((tt-(trek>0?turnOf()*pace.x+R(1u)*.22:pow(R(1u),1.6)*1.05))/span,0.,1.);}
int strand(){return int(R(3u)*2.999);} // dòng hạt bện từ ba sợi: một vàng, hai đen
/* cổng thành thẻ: hạt ở phía sau máy quay chỉ hiện khi đã tới gần mặt thẻ, không bay ngang che chữ */
float veil(float d,float dist){return mA==18&&mB==21&&at(B).w>=48.?smoothstep(.72,.97,d/dist):1.;}
/* hạt đưa tin: vài nghìn hạt đầu danh sách, cứ chui ra khỏi nút rồi lại chui vào (chế độ 22: nút dài, 23: dấu cộng tròn) */
bool scout(vec4 p,int m){return (m==22||m==23)&&p.w>=48.&&p.w<60.;}
float solid(vec4 p,int m){return (m>=20&&m<30&&p.w>=48.)||(trek>0&&m==30)?1.:0.;}
`;
const SIM = `${HEAD}${PHASE}
layout(location=0) in vec4 aPos;layout(location=1) in vec4 aVel;
uniform float time,dt,calm,rush,punch,burst;uniform vec4 hit,wave,gate;uniform vec2 flow;uniform mat4 ride,rideWas,moveTo;uniform float deep,zoom,ball,reach;uniform vec3 rail[4];uniform vec4 stage;
out vec4 oPos;out vec4 oVel;
float funnelR(float u){return .16+pow(u,2.1)*2.9;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 live(vec4 q,int m,float t,float h){
  vec3 p=q.xyz;
  if(m==2){p.z+=sin(t*1.5+p.z*2.2)*.14;p.xy=rot(t*.12*(fract(p.z*.909+.25)>.5?1.:-1.))*p.xy;}
  else if(m==3){float u=(p.y+3.)/6.,w=fract(u-t*.045*(.7+h*.6));p.xz=rot(t*.35+(w-u)*5.2)*p.xz*(funnelR(w)/funnelR(u));p.y=w*6.-3.;}
  else if(m==5){p.xz=rot(t*.14)*p.xz;p.xy=rot(.22)*p.xy;}
  else if(m==9){p.xz=rot(t*(length(p)>2.4?.1:length(p)>1.4?-.18:.4))*p.xz;}
  else if(m==15){p.xy=rot(sin(t*.55)*.09)*p.xy+vec2(cos(t*.7),sin(t*.7))*.2;} // kính lúp soi vòng quanh
  else if(m==16){p.z+=sin(p.x*.95+t*1.1)*.17;p.y+=sin(p.x*.8+t*.7)*.06;} // logo lượn như lá kim loại
  else if(m==17){vec2 s=sign(p.xy);p.y+=sin(t*1.05+s.x*1.1+s.y*2.)*.13;p.z+=cos(t*.8+s.x*2.+s.y)*.2;} // bốn mảnh nổi lệch nhịp
  else if(scout(q,m)){ // z giữ hướng đi ra khỏi mép nút; lúc đầu và cuối nằm khuất dưới nút
    float w=fract(t*(.13+h*.13)+h*7.31),far=(m==22?.95:2.4)*(.35+.65*fract(h*13.7)),o=far*(sin(w*3.14159)*1.3-.3),a=q.z+(m==23?(w-.5)*1.7:0.);vec2 d=vec2(cos(a),sin(a));
    p.xy=m==23?d*(3.+o):q.xy+d*o+vec2(-d.y,d.x)*(w-.5)*far;p.z=sin(w*6.283+h*9.)*far*.3;}
  else if(m==30)p=gate.xyz+p*gate.w; // logo nhỏ trên menu: nơi khối hạt sinh ra
  return p;}
bool onRoad(vec4 q,int m){return m==18||(m==21&&q.w<48.);} // con đường: đứng yên trong không gian, máy quay đi tới
vec3 spot(vec4 q,int m,float t,float h,mat4 M){return onRoad(q,m)?(M*vec4(q.xyz,1.)).xyz:live(q,m,t,h);}
/* xung sáng chạy dọc mép đường về phía trước; từng con số và ba cánh cổng chỉ hiện khi đi tới lượt của nó */
float lamp(vec4 q,int m){if(!onRoad(q,m))return 1.;float s=-q.z/deep;
  float left=-(ride*vec4(q.xyz,1.)).z/deep+8.5;
  if(q.y>.06&&s<52.&&abs(s-(s<22.?13.:s<40.?31.:49.))<.3)return s<22.?smoothstep(13.4,9.6,left):smoothstep(23.,11.,left);
  if(q.y>.06&&s>77.)return smoothstep(50.,37.,left);
  return fract(q.w)>.5&&q.y<.06?.6+1.6*pow(.5+.5*sin(s*.8-time*3.),6.):1.;}
vec3 curl(vec3 p,float t){ // xoáy trơn, không nguồn không đích
  return vec3(cos(p.y*1.7+t)-sin(p.z*1.3-t*.7),cos(p.z*1.9+t*.8)-sin(p.x*1.5+t),cos(p.x*1.6-t*.9)-sin(p.y*1.4+t*.6))
    +.5*vec3(cos(p.y*3.9-t)-sin(p.z*3.1),cos(p.z*3.7)-sin(p.x*4.1-t),cos(p.x*3.3+t)-sin(p.y*4.3));}
void main(){
  float h=R(1u),g=R(2u);vec4 b=at(B),a=at(A);
  vec3 goal=spot(b,mB,time,h,ride),was=spot(b,mB,time-dt,h,rideWas),from=(bring*vec4(spot(a,mA,time,h,ride),1.)).xyz;
  float bright=floor(b.w)/16.*lamp(b,mB),tint=fract(b.w)/.9;
  float way=phase(),k=smoothstep(0.,1.,way);
  vec3 carry=(onRoad(b,mB)?(goal-was)*k:vec3(0))+(onRoad(a,mA)?(from-(bring*vec4(spot(a,mA,time,h,rideWas),1.)).xyz)*(1.-k):vec3(0)); // đi cùng máy quay, không bị trễ
  bool jump=k>=1.&&!onRoad(b,mB)&&distance(goal,was)>1.;
  if(trek>0){ // gom lại, chảy theo đường cong, rồi rót vào chỗ; đi ngược thì chạy đúng các bước đó từ cuối về đầu
    float x=trek==2?1.-way:way,f=trek==2?1.-turnOf():turnOf(),t=smoothstep(stage.x*.35,stage.y,x)*mix(reach,1.,f),i=1.-t,rad=stage.w*(.6+.4*sin(t*3.14159)),turn=float(strand())*2.0944+t*8.-time*1.4;
    vec3 on=rail[0]*i*i*i+rail[1]*3.*i*i*t+rail[2]*3.*i*t*t+rail[3]*t*t*t,along=(rail[1]-rail[0])*i*i+(rail[2]-rail[1])*2.*i*t+(rail[3]-rail[2])*t*t;
    vec3 side=normalize(vec3(-along.y,along.x,0.)+vec3(1e-5,0,0)),rough=vec3(R(0u),R(2u),R(4u))*2.-1.;
    vec3 body=side*(cos(turn)*rad+sin(t*8.-time*2.6)*rad*.7)+vec3(0,0,sin(turn)*rad)+rough*rough*rough*rad*.45;
    if(ball>.5)body=normalize(rough+1e-3)*pow(R(5u),.4)*rad*(1.+.12*sin(time*3.+rough.x*4.));
    vec3 s=trek==2?goal:from,e=trek==2?from:goal;
    goal=mix(mix(s,on+body,smoothstep(0.,stage.x,x)),e,smoothstep(stage.z,1.,x));
  }else goal=mix(from,goal,k);
  /* giữa đường cả khối bện thành một dòng chảy: hạt trước hạt sau nối đuôi nhau, thân dày mỏng như đang thở */
  float turn=way*4.6+time*.8;vec3 skin=normalize(vec3(R(0u),R(3u),R(4u))*2.-1.+1e-3)*flow.y*sqrt(g)*(.7+.4*sin(way*8.-time*2.2));
  vec3 cord=vec3(sin(turn)*flow.y*1.5,(.5-way)*flow.x,cos(turn)*flow.y*1.3)+skin;goal=mix(goal,cord,sin(way*3.14159)*burst);
  float lit=floor(a.w)/16.*lamp(a,mA);if(trek>0&&onRoad(b,mB))lit=min(lit,1.)*min(1.,lamp(b,mB)); // số chưa tới lượt thì không lộ ra lúc đường đang trải
  bright=mix(lit,bright,k);tint=mix(fract(a.w)/.9,tint,k);
  vec3 p=(moveTo*vec4(aPos.xyz,1.)).xyz+carry,v=mat3(moveTo)*aVel.xyz,to=goal-p;float far=length(to);
  float K=mix(8.,19.,g)*rush*rush,D=1.84*sqrt(K);
  vec3 F=curl(p*.55/zoom+h*.5,time*.35)*smoothstep(.12,2.4,far/zoom)*(trek>0?1.6:4.2)*zoom*rush+curl(p*.9,time*.22)*.05;
  vec3 away=p-hit.xyz;float near=1.-smoothstep(0.,1.15,length(away));if(mB>=20&&mB<30)away+=(vec3(R(0u),R(3u),R(4u))-.5)*vec3(3.4,3.,.6); // quanh chữ thì văng tứ phía
  F+=normalize(away+1e-4)*near*hit.w*20.;
  vec3 out_=p-wave.xyz;float reach=length(out_),crest=exp(-pow((reach-wave.w*7.)*2.2,2.))*punch*exp(-wave.w*1.6); // vòng sóng lan từ chỗ chạm
  F+=out_/max(reach,.05)*crest*34.;bright*=1.+crest*2.2;
  v+=(to*K-v*D+F)*dt;float sp=length(v);v*=min(1.,26.*zoom*rush/max(sp,1.));p+=v*dt;
  if(jump||calm>.5){p=goal;v=vec3(0);}
  float e=jump?1.:1.-exp(-dt*4.5*rush);oPos=vec4(p,mix(aPos.w,bright,e));oVel=vec4(v,mix(aVel.w,tint,e));
}`;
const NONE = `${HEAD}out vec4 o;void main(){o=vec4(0);}`;
/* điểm này có nằm trong khối đen không (dùng trong lượt vẽ từng hạt) */
const SHORE = `uniform vec3 band[4];uniform float breadth,height;
float inkAt(vec4 g){vec2 f=(g.xy/g.w*.5+.5)*vec2(breadth,height);float d=0.;for(int i=0;i<4;i++)d=max(d,step(band[i].x,f.y)*step(f.y,band[i].y)*step(band[i].z,min(f.x,breadth-f.x)));return d;}
`;
const DRAW = `${HEAD}${PHASE}${SHORE}
layout(location=0) in vec4 aPos;layout(location=1) in vec4 aVel;
uniform mat4 V;uniform vec4 P;uniform vec4 lens;uniform float px,size,maxR;out vec3 c;out float rad;
void main(){
  float glow=1.-mix(solid(at(A),mA),solid(at(B),mB),phase());if(glow<.01){gl_Position=vec4(2,2,2,1);gl_PointSize=1.;c=vec3(0);rad=1.;return;} // hạt in vẽ ở lượt sau
  vec4 q=V*vec4(aPos.xyz,1.);float d=-q.z;
  gl_Position=vec4(q.x*P.x+P.z*d,q.y*P.y+P.w*d,d*.5,d);if(d<.6){gl_Position=vec4(2,2,2,1);}
  float s=size*px/d*(.75+.5*fract(float(gl_VertexID)*.618));float coc=lens.y*abs(d-lens.x)/d*px*.01;
  float r=clamp(sqrt(s*s+coc*coc),1.,maxR);rad=r;gl_PointSize=r;
  vec3 tone=mix(vec3(1.),vec3(1.,1.,0.),clamp(aVel.w,0.,1.))*(1.+2.6*step(.994,fract(float(gl_VertexID)*.7548))); // trắng, vàng #FFFF00, vài hạt lấp lánh
  c=tone*glow*(trek>0&&(mA==18||mB==18)?max(inkAt(gl_Position),1.-smoothstep(.2,.6,mB==18?phase():1.-phase())):1.)*veil(d,-V[3].z)*min(aPos.w,2.6)*lens.z*s*s/(r*r)*smoothstep(.6,2.5,d)*exp(-max(d-lens.x,0.)*lens.w);
}`;
const DOT = `${HEAD}in vec3 c;in float rad;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;float a=rad<2.5?1.:rad<7.?smoothstep(1.,.2,r)*1.5:smoothstep(1.,.86,r)*(.75+.4*r*r);o=vec4(c*a,1.);}`;
/* Hạt in: chấm vuông đặc màu, không cộng sáng. Lúc bay chỉ một phần nhỏ hiện rõ, về tới chỗ thì khít lại thành chữ hoặc ảnh. */
const PRINT = `${HEAD}${PHASE}${SHORE}
layout(location=0) in vec4 aPos;layout(location=1) in vec4 aVel;
uniform mat4 V;uniform vec4 P;uniform float px,fade,ghost,grain,pop,chipSize,orbit;uniform vec2 dots,tones,tall;uniform float unitA;uniform ivec2 pics;uniform sampler2D P0,P1,P2,P3,P4,P5,P6;out vec4 c;
uniform float round,thin;bool ball(){return round>.5;}
vec3 paint(vec4 p,int pic,float tone,float tall){ // chữ: màu mực của nền, chữ đen trên ô vàng, ô vàng
  if(pic<0){float t=fract(p.w);if(tone>1.5)return t>.2&&t<.7?vec3(1.,1.,0.):vec3(.043,.043,.051);return t<.2?mix(vec3(.043,.043,.051),vec3(.94),tone):t<.7?vec3(.043,.043,.051):vec3(1.,1.,0.);}
  vec2 uv=vec2(p.x/6.+.5,.5-p.y/(2.*tall));return pic==0?textureLod(P0,uv,0.).rgb:pic==1?textureLod(P1,uv,0.).rgb:pic==2?textureLod(P2,uv,0.).rgb:pic==3?textureLod(P3,uv,0.).rgb:pic==4?textureLod(P4,uv,0.).rgb:pic==5?textureLod(P5,uv,0.).rgb:textureLod(P6,uv,0.).rgb;}
void main(){
  gl_Position=vec4(2,2,2,1);gl_PointSize=1.;c=vec4(0);
  vec4 a=at(A),b=at(B);float k=phase(),pa=solid(a,mA),pb=solid(b,mB),on=mix(pa,pb,k)*fade;if(trek>0&&mA==18)on*=smoothstep(.62,.88,k);if(on<.01)return; // rời con đường: số và cổng tan vào dòng hạt rồi mới hiện thành mảnh
  vec4 q=V*vec4(aPos.xyz,1.);float d=-q.z;if(d<.6)return;
  float far=min(pa>.5&&mA!=30?distance(aPos.xyz,(bring*vec4(a.xyz,1.)).xyz)/unitA:9.,pb>.5?distance(aPos.xyz,b.xyz):9.),home=1.-smoothstep(.015,.7,far),g=R(2u),lone=step(.9,g);
  vec3 col=pa<.5?paint(b,pics.y,tones.y,tall.y):pb<.5?paint(a,pics.x,tones.x,tall.x):mix(paint(a,pics.x,tones.x,tall.x),paint(b,pics.y,tones.y,tall.y),smoothstep(.35,.65,k));
  float dark=1.-smoothstep(.1,.4,max(col.r,max(col.g,col.b)));vec3 coat=R(0u)<.3?vec3(1.,1.,0.):mix(vec3(.15,.15,.16),vec3(.9),mix(mod(tones.x,2.),mod(tones.y,2.),k));
  if(trek>0){float night=max(inkAt(vec4(q.x*P.x+P.z*d,q.y*P.y+P.w*d,0.,d)),max(mod(tones.x,2.)*(1.-smoothstep(0.,.15,k)),mod(tones.y,2.)*smoothstep(.85,1.,k)));coat=(ball()?R(0u)<.33:strand()==0)?vec3(1.,1.,0.):mix(vec3(.09,.09,.1),vec3(.94),night);dark=1.;}
  col=mix(mix(col,coat,dark),col,home); // chữ đen: lúc bay là khối đen (trắng trên nền đen) lẫn vàng, về chỗ thành màu thật
  float seat=mix(dots.x,dots.y,k)*px/d*1.35,fly=grain*(1.+lone*1.2+5.*pow(R(4u),40.));
  gl_PointSize=max(1.,mix(fly,seat,home));gl_Position=vec4(q.x*P.x+P.z*d,q.y*P.y+P.w*d,d*.5,d);
  float alpha=on*veil(d,-V[3].z)*mix(mix(.62,.95,lone),1.,home*home)*(1.-ghost);
  if(trek>0){alpha=on*(1.-ghost)*max(home,step(R(5u),thin))*(mA==30?smoothstep(.02,.08,k):1.);if(alpha<.01){gl_Position=vec4(2,2,2,1);return;}} // đang chảy thì chỉ hiện bớt hạt cho dòng hạt thoáng, rõ từng sợi
  float chip=step(1.-pop,R(3u))*smoothstep(.1,.3,far)*ghost; // chữ đã ghép xong: con trỏ làm bật ra vài mảnh vuông to, đen (trắng) và vàng
  if(chip>0.){col=R(0u)<.42?vec3(1.,1.,0.):mix(vec3(.043,.043,.051),vec3(.94),tones.y);gl_PointSize=grain*chipSize*mix(6.,19.,R(2u)*R(2u))*chip;alpha=max(alpha,on);}
  if(scout(b,mB)){col=R(0u)<.45?vec3(1.,1.,0.):vec3(.043,.043,.051);gl_PointSize=grain*(1.6+3.4*g*g);alpha=on*mix(.7,orbit,k);}
  c=vec4(col*alpha,alpha);
}`;
/* nền đen đang nằm ở đâu trên màn hình; only: hạt sáng chỉ hiện trong nền đen, không tràn sang nền giấy */
const BANDS = `uniform vec3 band[4];uniform float only,breadth;
float inked(){float d=0.;for(int i=0;i<4;i++)d=max(d,step(band[i].x,gl_FragCoord.y)*step(gl_FragCoord.y,band[i].y)*step(band[i].z,min(gl_FragCoord.x,breadth-gl_FragCoord.x)));return d;}
`;
const FLAT = `${HEAD}in vec4 c;out vec4 o;void main(){o=c;}`;
const QUAD = `${HEAD}out vec2 uv;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=q;gl_Position=vec4(q*2.-1.,0.,1.);}`;
const TRAIL = `${HEAD}in vec2 uv;uniform sampler2D X,Y;uniform float k;uniform vec2 shift;out vec4 o;void main(){o=vec4(mix(texture(X,uv).rgb,texture(Y,uv-shift).rgb,k),1.);}`;
const DOWN = `${HEAD}in vec2 uv;uniform sampler2D X;uniform vec2 px;out vec4 o;vec3 s(float x,float y){return min(texture(X,uv+vec2(x,y)*px).rgb,vec3(14.));}
void main(){vec3 c=s(0.,0.)*.25+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625;o=vec4(c,1.);}`;
const UP = `${HEAD}in vec2 uv;uniform sampler2D X;uniform vec2 px;out vec4 o;void main(){vec3 c=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)c+=texture(X,uv+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(c/16.*.85,1.);}`;
const FINAL = `${HEAD}${BANDS}in vec2 uv;uniform sampler2D X,Y;uniform float bloom,fade,ink;out vec4 o;
void main(){vec3 s=texture(X,uv).rgb*fade,b=texture(Y,uv).rgb*bloom*fade;float dark=inked();if(only>.5&&dark<.5){o=vec4(0);return;}
  if(dark>.5){ // trên nền đen hạt là ánh sáng: chỗ dày hạt rực lên rồi ngả trắng
    vec3 l=s+b;float m=max(l.r,max(l.g,l.b));
    vec3 t=l*((1.-exp(-m))/max(m,1e-4));t=mix(t,vec3(1.-exp(-m)),smoothstep(1.4,8.,m)*.5);
    t=mix(12.92*t,1.055*pow(max(t,vec3(1e-6)),vec3(1./2.4))-.055,step(.0031308,t));
    t=max(vec3(0.),t+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.55)-.5)/180.);o=vec4(t,max(t.r,max(t.g,t.b)));}
  else{ // trên nền giấy: vàng #FFFF00 và xám trung tính
    float n=s.r*ink,m=b.r,cream=clamp((s.b/max(s.r,1e-4)-.03)/.77,0.,1.),cover=1.-exp(-n*1.9),glow=(1.-exp(-m*ink*1.8))*.2;
    vec3 body=mix(mix(vec3(.96,.94,0.),vec3(1.,1.,0.),smoothstep(.05,.6,n)),mix(vec3(.52,.52,.54),vec3(.80,.80,.82),smoothstep(.15,1.4,n)),smoothstep(.25,.85,cream));
    vec3 air=vec3(1.,1.,.12);o=vec4(air*glow,glow)*(1.-cover)+vec4(body*cover,cover);}
}`;

export const prints = (mode) => mode >= 20 && mode < 30;
export const flat = (mode) => prints(mode) && mode !== 21; // 21: bảng thẻ in cộng với mặt đường còn sáng

export const LEVELS = [[1, 1], [0.84, 1], [0.84, 0.5], [0.7, 0.5], [0.7, 0.25], [0.58, 0.25], [0.5, 0.125]]; // [độ phân giải, phần hạt còn dùng]

export function createEngine(canvas, { count, wide, layers, maxDpr }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info'), soft = /swiftshader|llvmpipe|basic render|software/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''); // máy không có card đồ hoạ
  const junk = []; const keep = (kind, thing) => { junk.push([kind, thing]); return thing; };
  const program = (vs, fs, feedback) => {
    const p = keep('Program', gl.createProgram());
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); gl.deleteShader(s); });
    if (feedback) gl.transformFeedbackVaryings(p, feedback, gl.SEPARATE_ATTRIBS);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i += 1) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  const sim = program(SIM, NONE, ['oPos', 'oVel']), draw = program(DRAW, DOT), print = program(PRINT, FLAT), trail = program(QUAD, TRAIL), down = program(QUAD, DOWN), up = program(QUAD, UP), final = program(QUAD, FINAL);

  const start = new Float32Array(count * 4), push = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) start[i * 4 + 3] = 0.3;
  const sides = [0, 1].map(() => {
    const vao = keep('VertexArray', gl.createVertexArray()), tf = keep('TransformFeedback', gl.createTransformFeedback()); gl.bindVertexArray(vao);
    const buffers = [start, push].map((data, at) => { const b = keep('Buffer', gl.createBuffer()); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_COPY); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 0, 0); return b; });
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf); buffers.forEach((b, i) => gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, i, b)); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    return { vao, tf };
  });
  const blank = keep('VertexArray', gl.createVertexArray());
  const targets = keep('Texture', gl.createTexture()), high = count / wide;
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, targets); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA16F, wide, high, layers);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  /* hai ô ảnh thay phiên: ảnh cũ tan ra trong lúc ảnh mới ghép lại; các ô sau: bảng logo khách hàng, số liệu, hình thức làm việc, nút "Chạm để xem", dấu cộng */
  const pictures = [0, 1, 2, 3, 4, 5, 6].map(() => {
    const t = keep('Texture', gl.createTexture()); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]));
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    return t;
  });

  let W = 0, H = 0, scale = 1, live = count, now = 0, hist = 0, scene = null, history = [], mips = [];
  const surface = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h }; };
  const clear = () => [scene, ...history, ...mips].forEach((s) => { if (s) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.f); } });
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * scale, w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (w === W && h === H) return;
    clear();
    W = canvas.width = w; H = canvas.height = h;
    scene = surface(w, h); history = [surface(w, h), surface(w, h)];
    mips = [2, 4, 8, 16, 32].map((k) => surface(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k))));
  };
  const bind = (unit, tex, at) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(at, unit); };
  const path = (u, s) => {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, targets); gl.uniform1i(u.T, 0); gl.uniform1i(u.wide, wide);
    gl.uniform1i(u.A, s.A); gl.uniform1i(u.B, s.B); gl.uniform1i(u.mA, s.mA); gl.uniform1i(u.mB, s.mB); gl.uniform1f(u.tt, s.tt); gl.uniform1f(u.span, s.span);
    gl.uniform1i(u.trek, s.trek.on); gl.uniform4fv(u.sweep, s.trek.sweep); gl.uniform2fv(u.pace, s.trek.pace); gl.uniformMatrix4fv(u.bring, false, s.trek.bring);
  };
  const mark = (u, s) => { gl.uniform3fv(u['band[0]'], s.bands); gl.uniform1f(u.only, s.only ? 1 : 0); gl.uniform1f(u.breadth, W); gl.uniform1f(u.height, H); };
  const pass = (prog, to) => { gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H); };

  return {
    resize, soft,
    get resolution() { return [W, H, scale, live]; },
    /* máy yếu: xen kẽ hạ độ phân giải và bớt hạt; hạt còn lại to và sáng hơn nên hình không nhạt đi, mọi hiệu ứng vẫn đủ */
    setLevel(i) { const [sharp, share] = LEVELS[i]; scale = sharp; live = Math.floor(count * share); resize(); },
    dispose() { clear(); junk.forEach(([kind, thing]) => gl[`delete${kind}`](thing)); },
    setShape(layer, data) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, targets); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, wide, high, 1, gl.RGBA, gl.FLOAT, data); },
    setPicture(i, image) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pictures[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); },
    frame(s) {
      const src = sides[now], dst = sides[now ^ 1]; let u = sim.u;
      gl.disable(gl.BLEND); gl.useProgram(sim.p); path(u, s); gl.uniform1f(u.burst, s.burst); gl.uniform4fv(u.gate, s.gate); gl.uniform2fv(u.flow, s.flow); gl.uniformMatrix4fv(u.ride, false, s.ride); gl.uniformMatrix4fv(u.rideWas, false, s.rideWas); gl.uniform1f(u.deep, s.deep);
      gl.uniformMatrix4fv(u.moveTo, false, s.trek.move); gl.uniform1f(u.zoom, s.trek.zoom); gl.uniform1f(u.ball, s.trek.ball); gl.uniform1f(u.reach, s.trek.reach); gl.uniform3fv(u['rail[0]'], s.trek.rail); gl.uniform4fv(u.stage, s.trek.stage);
      gl.uniform1f(u.time, s.time); gl.uniform1f(u.dt, s.dt); gl.uniform1f(u.rush, s.rush); gl.uniform1f(u.calm, s.calm ? 1 : 0); gl.uniform4fv(u.hit, s.hit); gl.uniform4fv(u.wave, s.wave); gl.uniform1f(u.punch, s.punch);
      gl.bindVertexArray(src.vao); gl.enable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, dst.tf);
      gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, s.bare ? s.scouts : live); gl.endTransformFeedback();
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.disable(gl.RASTERIZER_DISCARD); now ^= 1;

      /* chỉ có hạt in thì bỏ hẳn các lượt vẽ ánh sáng, đây là phần nặng nhất với máy yếu */
      if (!s.glow) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      else {
      pass(draw, scene); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); u = draw.u; path(u, s); mark(u, s);
      gl.uniformMatrix4fv(u.V, false, s.view); gl.uniform4fv(u.P, s.proj); gl.uniform4f(u.lens, s.focus, s.blur, (s.gain * count) / live, s.fog); gl.uniform1f(u.px, H * 0.5 * s.proj[1]); gl.uniform1f(u.size, s.size); gl.uniform1f(u.maxR, Math.max(8, H / 42));
      gl.bindVertexArray(sides[now].vao); if (!flat(s.mA) || !flat(s.mB)) gl.drawArrays(gl.POINTS, 0, live); gl.disable(gl.BLEND); gl.bindVertexArray(blank);

      const old = history[hist], cur = history[hist ^= 1];
      pass(trail, cur); bind(0, scene.t, trail.u.X); bind(1, old.t, trail.u.Y); gl.uniform1f(trail.u.k, s.trail); gl.uniform2fv(trail.u.shift, s.shift); gl.drawArrays(gl.TRIANGLES, 0, 3);
      let from = cur; mips.forEach((m) => { pass(down, m); bind(0, from.t, down.u.X); gl.uniform2f(down.u.px, 1 / from.w, 1 / from.h); gl.drawArrays(gl.TRIANGLES, 0, 3); from = m; });
      gl.enable(gl.BLEND); for (let i = mips.length - 1; i > 0; i -= 1) { pass(up, mips[i - 1]); bind(0, mips[i].t, up.u.X); gl.uniform2f(up.u.px, 1 / mips[i].w, 1 / mips[i].h); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
      pass(final, null); bind(0, cur.t, final.u.X); bind(1, mips[0].t, final.u.Y); gl.uniform1f(final.u.bloom, s.bloom); gl.uniform1f(final.u.fade, s.fade); gl.uniform1f(final.u.ink, s.ink); mark(final.u, s); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      if ((!prints(s.mA) && !prints(s.mB)) || s.fade < 0.01) return;
      const only = s.ghost > 0.99 && !s.pop, points = only ? Math.min(s.scouts, live) : live; // ghép xong thì chỉ còn vẽ các hạt đưa tin
      if (!points) return;
      u = print.u; gl.useProgram(print.p); path(u, s); mark(u, s); gl.uniform1f(u.unitA, s.trek.unit); gl.uniform1f(u.round, s.trek.ball); gl.uniform1f(u.thin, s.trek.thin); pictures.forEach((t, i) => bind(i + 1, t, u[`P${i}`]));
      gl.uniformMatrix4fv(u.V, false, s.view); gl.uniform4fv(u.P, s.proj); gl.uniform1f(u.px, H * 0.5 * s.proj[1]); gl.uniform1f(u.fade, s.fade); gl.uniform1f(u.ghost, s.ghost); gl.uniform1f(u.orbit, s.scouts ? 1 : 0); gl.uniform2fv(u.tall, s.tall); gl.uniform1f(u.chipSize, canvas.clientWidth < 800 ? 0.6 : 1); gl.uniform1f(u.pop, s.pop / live);
      gl.uniform1f(u.grain, (W / canvas.clientWidth) * 1.15); gl.uniform2iv(u.pics, s.pics); gl.uniform2fv(u.tones, s.tones); const fuller = Math.sqrt(count / live); gl.uniform2f(u.dots, s.dots[0] * fuller, s.dots[1] * fuller);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(sides[now].vao); gl.drawArrays(gl.POINTS, 0, points); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    },
  };
}
