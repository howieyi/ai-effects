// 用场景颜色缓冲做折射。液面前沿和后沿分别对应水槽的近端和远端。
export const water = /* glsl */ `
varying vec2 uv0;
uniform sampler2D objects;
uniform float time, aspect, flood, impact, energy, scale;
uniform vec2 center;
uniform vec3 soda;

float rand(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),
             mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);
}
float bubbles(vec2 p,float size,float speed){
  p.y-=speed*time;
  p.x+=.012*sin(time*2.+p.y*14.);
  vec2 cell=floor(p*size);
  float seed=rand(cell);
  vec2 v=(fract(p*size)-.2-.6*vec2(rand(cell+2.),seed))/(.018+.068*seed);
  float r=length(v);
  return (.33*exp(-32.*abs(r-.85))+.76*exp(-14.*dot(v-vec2(-.31,.48),v-vec2(-.31,.48)))+.18*(1.-smoothstep(.6,1.,r)))*smoothstep(.26,.68,seed);
}
void main(){
  vec2 uv=uv0;
  float t=time, x=uv.x*aspect;
  float chop=sin(23.*x+t*2.)*.002+sin(49.*x-t)*.0014;
  float swell=sin(7.*x+t*3.)*(.003+flood*.022+.014*energy);
  float line=.287+flood*.83+swell+chop;
  float depth=line-uv.y;
  float back=line+.14+chop*1.4;
  vec2 p=vec2(x-center.x*aspect,(uv.y-line-.052)*4.);
  float d=length(p)/scale;
  float spread=impact*.62+.117;
  float pulse=exp(-abs(d-spread)*12.)*exp(-impact*2.);
  float ring=sin(d*118.-t*7.)*(.52+.35*energy+1.1*pulse)*smoothstep(.06,.14,d)*exp(-d*3.7);
  vec2 st=vec2(x,uv.y*4.);
  float wave=noise(st*9.+t*.62)+noise(st*24.-t*.62)*.44+noise(st*52.+t)*.16+ring;
  float glint=smoothstep(.91,1.23,wave)*.21;
  float sheen=smoothstep(.88,1.,sin(d*124.-t*6.+wave*3.))*exp(-d*3.6);
  float wet=smoothstep(-.003,.003,depth);
  vec2 offset=vec2(wave-.8,noise(st*17.+t)-.5);
  vec4 obj=texture2D(objects,uv+wet*clamp(offset,vec2(-.65),vec2(.65))*.005);
  vec3 rgb=pow(max(obj.rgb,vec3(0.)),vec3(.45455));
  float shade=exp(-pow(abs(x-center.x*aspect-.09)/(.149*scale),2.)-pow(abs(uv.y-center.y+.06)/(.23*scale),2.));
  float surface=smoothstep(-.015,.015,back-uv.y);
  vec3 color=mix(soda,vec3(1.),.32+glint+.12*wave);
  float alpha=surface*(.61+.2*glint);
  color*=1.-shade*.31;
  // 镜像与高光随波峰偏移
  vec4 reflection=texture2D(objects,vec2(uv.x,2.*(line+.05)-uv.y)+offset*.047);
  color=mix(color,sqrt(reflection.rgb),reflection.a*.32);
  color=mix(color,rgb,obj.a);
  alpha=mix(alpha,obj.a+(1.-obj.a)*alpha,obj.a);
  if(surface<.01){
    color=mix(vec3(.14,.04,.09),rgb,obj.a);
    alpha=max(shade*.23,obj.a);
  }
  float focus=exp(-d*3.7);
  float crest=smoothstep(1.,1.37,wave)*(.11+focus*.46+pulse*.45)+sheen*.46;
  color+=vec3(crest)*surface*(1.-obj.a*.95);
  vec3 lower=soda*(.95-.24*min(depth*3.,1.)+.18*noise(vec2(x*4.,uv.y*6.)+t*.18));
  lower+=vec3(.11,.105,.08)*exp(-abs(depth)*9.);
  lower*=1.-.48*shade*(1.-flood);
  lower=mix(lower,rgb,obj.a*max(.2,.69-depth*1.9)*(1.-smoothstep(.34,.95,flood)));
  vec2 b=vec2(x,uv.y);
  lower+=vec3(bubbles(b,19.,.1)+bubbles(b,32.,.16))*(.29+flood*.48+energy*.6+focus);
  lower+=vec3(bubbles(b,42.,.33))*exp(-abs(p.x+.07)*23.)*1.45;
  color=mix(color,lower,wet);
  color+=vec3(.36)*exp(-abs(depth)*600.);
  gl_FragColor=vec4(color,mix(alpha,1.,wet));
}`;
