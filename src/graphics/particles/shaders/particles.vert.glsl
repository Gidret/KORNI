precision highp float;
#ifdef FEEDBACK
out vec4 tint;
#else
attribute vec4 xy;
attribute vec4 properties;
varying vec4 tint;
#endif
uniform vec4 rect,paint;
uniform vec3 paper,accent;
uniform float variation;
void main(){
 #ifdef FEEDBACK
 vec4 xy,properties;
 simulate(xy,properties);
 if(properties.z<1./255.){
   gl_Position=vec4(2.,2.,0.,1.);
   gl_PointSize=1.;
   tint=vec4(0.);
   return;
 }
 #endif
 float z=properties.x,seed=properties.y,moved=properties.z,speed=properties.w;
 float perspective=1.+clamp(z*.004,-.19,.22);
 vec2 q=rect.xy+xy.xy+xy.zw*perspective+vec2(.16,-.1)*z;
 gl_Position=vec4((q/rect.zw-.5)*vec2(2.,-2.),0.,1.);
 float random=fract(seed*79.73);
 gl_PointSize=max(1.,paint.x*perspective*(.73+.58*random)*paint.y);
 vec3 tone=seed<.8?paper:seed<.95?mix(vec3(.906,.925,1.),vec3(.725,.784,1.),random):mix(accent,vec3(.51,.58,1.),random);
 tint=vec4(mix(paper,tone,clamp(moved*variation,0.,1.))*(.95+.09*speed+.05*random),moved*paint.z*clamp(.88+z*.004+speed*.11,.55,1.));
}
