// Display-referred colour, with a warm key and broad cool fill.
varying vec3 vColor;
varying vec3 vPoint;
uniform vec3 key;
uniform vec3 tint;
uniform float time;
uniform float happy;
attribute vec2 shade;
attribute vec3 flow;
#ifdef STRAND
attribute vec3 strand;
#endif
vec3 animate(vec3 p) {
    float chest = smoothstep(0.9,1.9,p.y)*(1.-smoothstep(2.35,2.77,p.y));
    p.z += chest*.014*sin(time*2.35);
    float ear = smoothstep(3.76,4.23,p.y);
    p.x += sign(p.x)*ear*happy*.095;
    p.z -= ear*happy*.13;
    return p;
}
void main() {
    vec3 n = normalize(normal);
    vec3 p = position;

    vec3 V = vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
    float gain = .76;
    float tip = 0.;
    float bib = max(shade.x,0.);
    float ear = max(-shade.x,0.);
    #ifdef STRAND
    tip = strand.y;
    gain = (.53+strand.z*.78)*(.92+tip*.23);
    p += flow*tip - n*.0035;
    vec3 width = normalize(cross(V,flow));
    p += strand.x*width;
    bib = smoothstep(.16,.78,bib+(strand.z-.5)*.51);
    #endif
    vec3 H = normalize(V+key);
    float facing = max(dot(n,V),0.);
    float diffuse = max(dot(n,key)*.77+.23,0.);
    float sky = .5+.5*n.y;
    float ao = clamp(shade.y+.06*tip,.0,1.);
    float fresnel = pow(1.-facing,3.);
    float rim = max(dot(n,normalize(vec3(.68,.58,-.54))),0.);
    float spec = pow(max(dot(n,H),0.),12.);
    vec3 color = vec3(.022,.02,.026)+vec3(.039,.042,.053)*sky;
    color += tint*(diffuse*.066+spec*.105);
    color += vec3(.72,.81,1.)*(.09*rim*rim+.25*fresnel*rim);
    color += fresnel*(.065+.18*diffuse)*tint;
    color += ear*vec3(.12,.058,.043);
    color = mix(color, vec3(.83,.795,.704)*(.48+.44*diffuse+.15*sky),bib);
    #ifdef NOSE
    color = vec3(.085,.078,.086)+tint*(diffuse*.068+spec*.19+.11*fresnel);
    gain = 1.;
    #endif
    vColor = color*gain*ao;
    vPoint = mix(position,p,.35);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(animate(p),1.);
}
