precision highp float;
attribute vec3 pos,nor,param,surface;
attribute vec4 data,frame;
uniform float stage,camera,aspect,time,selectedLeaf,prevLeaf,opening;
uniform vec2 mouse;
uniform vec4 view,wind,touch;
uniform vec3 rig;
varying vec3 normal;
varying vec4 info,aux,lumen;
varying vec2 section;

void main(){
    float blade=param.z;
    float leaf=param.y<0.?1.:mix(1.-step(.1,abs(param.y-prevLeaf)),1.-step(.1,abs(param.y-selectedLeaf)),opening);
    float age=stage-data.z;
    // Сначала вырастает ось. Ширина листа догоняет прожилку, у кончика остаётся почка.
    float tip=smoothstep(-.047,.006,age);
    float shell=smoothstep(-.025,.115,age);
    float open=smoothstep(-.015,.079,age);
    float growth=tip*mix(.17+.83*shell,.09+.91*open,blade);
    float z=pos.z*view.x-pos.x*view.y;
    float scale=(1.+z*DEPTH)*view.z;
    vec2 q=vec2((pos.x*view.x+pos.z*view.y)/aspect,pos.y+camera-.5+z*mouse.y*VERTICAL)*scale;
    float lag=param.x*4.8+frame.z*.8;
    float bend=frame.z*(wind.y*sin(wind.x-lag)+wind.z);
    q+=vec2(view.w+z*rig.x+wind.w*sin(time*.81+pos.y*5.+pos.x*4.)+bend/aspect,
            rig.y+wind.w*.8*cos(time*.81+pos.x*4.)+bend*.35);
    vec2 delta=(touch.xy*.5-q)*vec2(aspect,1.);
    float influence=touch.z*exp(-dot(delta,delta)*60.);
    q+=delta/vec2(aspect,1.)*influence*(.036+.047*frame.z);
    float radius=data.x*scale*growth*(.23+.77*leaf);
    vec3 offset=nor;
    offset.xy+=blade*vec2(.06,-.09)*(1.-open)*sin(3.14159*data.y);
    q+=offset.xy/vec2(aspect,1.)*radius;
    gl_Position=vec4(q.x*2.,-q.y*2.,-z-offset.z*radius*.85,1.);
    normal=vec3(surface.x*view.x+surface.z*view.y,surface.y,surface.z*view.x-surface.x*view.y);
    aux=vec4(leaf,influence,blade,frame.w);
    info=vec4(data.y,age,data.w,tip);
    lumen=vec4(param.x,data.x,scale,open);
    section=frame.xy;
}
