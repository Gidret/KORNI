precision highp float;
#ifdef FEEDBACK
in vec4 tint;
out vec4 color;
#else
varying vec4 tint;
#define color gl_FragColor
#endif
uniform vec4 paint;
uniform float glow;
void main(){
 float r=length(gl_PointCoord-.5)*2.;
 float edge=1.-smoothstep((1.-paint.w)/paint.y,1./paint.y,r);
 float alpha=tint.a*min(1.,edge+glow*exp(-r*r*3.8)*(1.-smoothstep(.65,1.,r)));
 color=vec4(tint.rgb*alpha,alpha);
}
