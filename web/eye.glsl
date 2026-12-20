varying vec3 local;
varying vec3 vNormal;
uniform float blink,side,happy;
uniform vec3 tint;
uniform sampler2D portrait;
float hash(float n){return fract(sin(n)*43758.5453);}
float glow(vec2 p,float r){return exp(-dot(p,p)/(r*r));}
void main() {
  vec2 p=local.xy;
  float r=length(p);
  float a=atan(p.y,p.x);
  float edge=smoothstep(.689,.793,r);
  float pupil=smoothstep(.502,.547,length(p*vec2(1.05,1.))+.009*hash(floor(a*231.))-.081*happy);
  float shadow=1.-smoothstep(-.35,.93,p.y)*.71;
  // Sample an annulus of iris fibres, independent of the pupil and corneal reflections.
  vec2 uv=vec2(441.,599.)+normalize(p)*clamp((r-.52)*114.+54.,52.,78.);
  vec3 iris=texture2D(portrait,uv/1254.).rgb;
  iris=mix(iris,vec3(.58,.675,.363),.27)*vec3(.87,.968,1.);
  iris*=shadow*(.79+.28*smoothstep(.5,.71,r));
  vec3 color=mix(vec3(.026,.028,.025),iris,pupil*(1.-edge)*smoothstep(.0,.32,local.z));
  vec2 v=normalize(vNormal).xy;
  float reflection=.304*glow(v-vec2(.02,.36),.46)+.11*glow(v-vec2(.4,.45),.23);
  color+=vec3(.61,.79,1.)*reflection;
  vec2 pane=(v-vec2(-.21,.32))*mat2(.97,.24,-.24,.97);
  float windowLight=(1.-smoothstep(.172,.21,abs(pane.x)))*(1.-smoothstep(.123,.167,abs(pane.y)));
  color+=vec3(.134,.152,.175)*windowLight*smoothstep(.003,.019,abs(pane.x))*smoothstep(.001,.022,abs(pane.y+.04));
  vec2 h=v-vec2(-.268,.356);
  color+=glow(h,.112)*.14+glow(h,.05)*.89+glow(h-vec2(.098,.022),.025)*.54;
  color+=glow(v-vec2(.48,.21),.029)*.41;
  float y=p.y-side*.139*p.x;
  float hTop=mix(.688-.53*p.x*p.x,.09-.42*p.x*p.x,blink);
  float hBottom=mix(-.758+.64*p.x*p.x,.102-.42*p.x*p.x,blink);
  float lid=min(hTop-y,y-hBottom);
  vec2 furUV=vec2(638.+side*204.+p.x*105.,591.+sign(y)*(97.+abs(lid)*68.));
  vec3 fur=texture2D(portrait,furUV/1254.).rgb*vec3(.59,.62,.68);
  color=mix(fur*(1.-smoothstep(-.17,-.028,lid)),color,smoothstep(.0,.058,lid));
  gl_FragColor=vec4(color*tint,1.);
}
