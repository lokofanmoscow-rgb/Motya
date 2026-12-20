uniform sampler2D portrait;
uniform vec3 tint;
varying vec3 vColor;
varying vec3 vPoint;
float hash(vec3 p) {
    p = fract(p*.1031);
    p += dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
void main(){
    float grain = hash(floor(vPoint*450.));
    vec3 color=vColor*(.91+.18*grain);
    if(vPoint.y>2.56){
      vec3 q=(vPoint-vec3(0.,3.24012,.46))/vec3(.907,.946,.92);
      vec3 p=vec3(.920505*q.x-.390731*q.z,q.y,.390731*q.x+.920505*q.z);
      p.xy=mat2(.997564,.069756,-.069756,.997564)*p.xy;
      p.y-=.054;
      float a=abs(p.x);
      float y=p.y;
      float ears=smoothstep(.33,.51,y);
      vec2 uv=vec2(638.+p.x*mix(752.,727.,ears),591.+y*mix(644.,664.,smoothstep(.0,.44,y)))/1254.;
      vec3 photo=texture2D(portrait,uv).rgb;
      float weight=smoothstep(-.1,.22,p.z+.165*ears)*smoothstep(-.727,-.49,y);
      weight*=1.-smoothstep(.532,.658,a);
      // Keep the 3D corneas and whiskers separate from the photographic fur.
      vec2 eye=(vec2(a,y)-vec2(.268,0.))/vec2(.122,.124);
      weight*=smoothstep(.86,1.08,length(eye));
      if(y<-.193 && a>.176 && photo.r>.23) photo*=.145/photo.r;
      if(y>.28 && photo.r>.31) weight*=.22;
      vec3 balanced=photo*vec3(.956,1.,1.072)*(.81+.18*grain)*tint;
      color=mix(color,balanced+color*.23,weight*.92);
    }
    gl_FragColor=vec4(color,1.);
}
