// One transform-feedback pass updates both state buffers and emits the point.
layout(location=0) in vec3 home;
layout(location=1) in vec3 offsetIn;
layout(location=2) in vec3 velocityIn;
out vec3 offsetOut;
out vec3 velocityOut;

uniform vec4 segment, field, impulse, curve, spring, motion, clockStep;
uniform float returnSpeed;

void simulate(out vec4 xy, out vec4 properties) {
  vec3 offset = clockStep.w > 0. ? vec3(0.) : offsetIn;
  vec3 velocity = clockStep.w > 0. ? vec3(0.) : velocityIn;
  vec2 delta = segment.zw - segment.xy;
  vec2 p = home.xy - segment.xy;
  float span = dot(delta,delta);
  float t = span > 0. ? clamp(dot(p,delta)/span,0.,1.) : 1.;
  vec2 r = p - delta*t;
  float dist2 = dot(r,r);
  bool nearField = field.w > 0. && dist2 < field.z*field.z;
  float a = home.z, b = fract(a*79.73);
  vec3 target = vec3(0.);
  if(nearField){
    float d = dist2 > 0. ? sqrt(dist2) : .001;
    vec2 normal = r/d;
    float power = field.w * pow(smoothstep(0.,1.,1.-d/field.z),curve.y) * (1.-(1.-t)*(.74-.37*curve.x));
    float swirl = impulse.y*(.45*(b-.5)+.94*tanh((field.y*normal.x-field.x*normal.y)/420.));
    float drive = power*field.z*impulse.x*(.42+.18*a)*(a>.964?1.42:1.)*(1.+.45*motion.x);
    float drag = impulse.z*power*motion.y*.018;
    float curl = impulse.w*power*motion.y*(2.+motion.x*3.6);
    target.xy = drive*(normal+vec2(-normal.y,normal.x)*swirl) + field.xy*drag +
      curl*vec2(cos(home.y*.086+clockStep.x*2.1+a*8.),-sin(home.x*.074+clockStep.x*2.1+b*6.));
    target.z = curve.z*(2.*b-1.)*power*motion.y;
  }
  if(nearField || any(notEqual(offset,vec3(0.))) || any(notEqual(velocity,vec3(0.)))){
    float inv = 1./(spring.z*(.8+.4*b));
    float stiffness = spring.x*(.93+.14*a)*(nearField?1.:returnSpeed);
    float damping = spring.y*(1.08-spring.w*.5)*(.96+b*.08);
    for(int j=0; j<8; ++j) {
      if(float(j)>=clockStep.z) break;
      velocity += ((target-offset)*stiffness-velocity*damping)*inv*clockStep.y;
      offset += velocity*clockStep.y;
    }
    float len=length(offset.xy);
    if(len>curve.w){offset.xy*=curve.w/len;velocity.xy*=.45;}
    if(!nearField && len<.08 && abs(offset.z)<.12 && length(velocity.xy)<1.3 && abs(velocity.z)<1.5){
      offset=vec3(0.);
      velocity=vec3(0.);
    }
  }
  offsetOut=offset;
  velocityOut=velocity;
  xy=vec4(home.xy,offset.xy);
  properties=vec4(offset.z,a,smoothstep(0.,max(.65,motion.y*8.),length(offset.xy)),min(1.,length(velocity.xy)/600.));
}
