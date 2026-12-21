precision highp float;
varying vec3 normal;
varying vec4 info,aux,lumen;
varying vec2 section;
uniform float time,stage;
uniform vec4 glass,optics,light,energy,events,touch;
uniform vec4 emission;
uniform vec3 rig;
uniform vec2 mouse;
// Плотность отражений полосовых источников в виртуальном окружении.
float strip(float x,float width){return 1./(1.+x*x/(width*width));}
void main(){
    if(info.w<.003) discard;
    float arc=lumen.x, thick=smoothstep(.002,.026,lumen.y);
    float s=info.x,seed=info.z;
    float detail=emission.w;
    vec3 N=normalize(normal);
    if(N.z<0.)N=-N;
    float micro=sin(arc*47.+N.y*4.+seed)*.054+sin(arc*91.-N.x*6.+seed)*.022;
    if(detail>3.)micro+=.009*sin(arc*211.+N.y*18.);
    N=normalize(N+optics.w*vec3(micro,-micro*.62,.014*sin(26.*arc)));
    vec3 V=normalize(vec3(.10*mouse.x,.085*mouse.y,1.));
    float face=clamp(abs(dot(N,V)),.001,1.);
    float f0=(glass.w-1.)/(glass.w+1.);
    float fresnel=f0*f0+(1.-f0*f0)*pow(1.-face,4.);
    float rim=pow(1.-face,1.65);
    vec3 reflected=reflect(-V,N);
    vec3 refracted=refract(-V,N,1./glass.w);
    // Длина оптического пути через сечение. Красный канал поглощается быстрее синего.
    float path=(.16+thick*1.32)*(.5+.5*face);
    vec3 trans=exp(-vec3(1.85,.91,.18)*path*optics.x);
    float warp=sin(arc*12.+seed+time*.27)*.22+micro;
    float field=reflected.x*.59+reflected.y*.69+reflected.z*.33+warp+light.x;
    float caustic=sin(6.2*face+1.37*reflected.y+sin(arc*16.+seed+N.x*2.)*.84+micro*4.);
    float bands=strip(caustic-.2,.1+glass.z*.34);
    float shadow=smoothstep(-.68,.97,caustic);
    float rough=.017+glass.z*.126;
    float broad=strip(field-.12,rough*3.2);
    float glint=strip(field,rough)+.52*strip(field+.145,rough*.44);
    float second=strip(reflected.y-.47+.27*sin(arc*9.+time*.24),rough*1.28);
    float edge=pow(1.-face,4.2);
    // Координата луча внутри эллиптической оболочки. Волокна следуют длине пути,
    // одна фаза на общем узле связывает дочерние и родительские участки.
    float across=section.x+optics.y*path*(refracted.x*.24+refracted.y*.17);
    float pulse=fract(arc*energy.y-time*energy.x+.025*sin(arc*5.-time*1.6));
    float flow=exp(-min(pulse*3.,1.-pulse)/energy.w);
    float front=exp(-abs(info.y-.03)*23.);
    float flash=events.x*strip(arc-events.y,.105);
    float interactive=aux.y*(.53+touch.w*.7);
    float flux=energy.z*(.45*flow+.83*front+flash+interactive+events.w);
    float fibers=0.;
    for(int j=0;j<5;j++){
        if(float(j)>=detail)break;
        float id=float(j),angle=arc*(7.9+id*.71)+id*2.42+.1*sin(arc*17.+id);
        float depth=cos(angle);
        float local=across-(.35+id*.087)*sin(angle)-aux.y*.045*sin(3.*angle);
        float thread=strip(local,(.015+.006*mod(id,3.))*(1.85-.92*thick));
        fibers+=thread*(.63+.31*depth)*(.73+.27*sin(id*13.+arc*13.-time*.64));
    }
    float vein=0.;
    if(aux.z>.5){
        float lateral=abs(section.x);
        float branches=fract(s*6.3-.96*lateral+.09*sin(12.*s+seed));
        vein=strip(lateral,.052)+.52*strip(branches-.5,.045)*(1.-lateral)*lumen.w;
        fibers*=.42;
        flux+=.36*exp(-abs(info.y-.048)*27.);
    }
    vec3 base=vec3(.004,.009,.036)+GLASS_COLOR*(.052+.12*thick+.16*broad);
    vec3 c=base*trans*glass.x+vec3(.01,.026,.104)*trans*optics.z*shadow;
    c+=light.y*(EDGE_COLOR*(glass.y*fresnel+.26*rim)*light.z+GLINT_COLOR*edge*.56);
    c+=light.y*emission.x*(vec3(.08,.17,.63)*broad+vec3(.18,.32,.95)*second*.62);
    c+=emission.x*(vec3(.097,.183,.58)*bands+vec3(.031,.09,.34)*shadow*.63);
    c+=GLINT_COLOR*light.w*pow(bands,4.)*(.22+.54*shadow)*(.55+.45*sin(12.*arc+seed));
    c+=GLINT_COLOR*glint*light.w*(.66+.48*thick+.4*interactive);
    c+=emission.y*vec3(.32,.57,1.)*(fibers*emission.z+vein)*(.91+flux)*(.44+.56*face);
    c+=(.08+.48*flux)*vec3(.03,.095,.4)*rig.z*(.3+face);
    c+=vec3(.18,.31,.63)*(front*.65+flux*.42);
    c+=aux.w*vec3(.06,.12,.35);
    c*=.46+.54*aux.x;
    // Мягкое ограничение только для ярких отражений. Фон и HTML не затрагиваются.
    c*=events.z;
    c=min(c,vec3(.78))+.22*(1.-exp(-max(c-.78,vec3(0.))*4.55));
    float alpha=info.w*mix(glass.x,1.,clamp(max(fresnel,glint*.55),0.,1.));
    gl_FragColor=vec4(c*alpha,alpha);
}
