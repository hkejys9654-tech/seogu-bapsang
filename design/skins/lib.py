import bpy,math,random
from mathutils import Vector,Matrix
def hexc(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
def reset(w,h,samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.device='CPU';c.samples=samples;c.use_denoising=True
    c.use_adaptive_sampling=True;c.adaptive_threshold=.03;c.max_bounces=6;c.diffuse_bounces=3
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.film_transparent=True
    s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='Standard'
    wd=bpy.data.worlds.new('w');s.world=wd;wd.use_nodes=True
    bg=wd.node_tree.nodes.get('Background') or wd.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value=hexc('#f3f5ff');bg.inputs[1].default_value=.62
    return s
_m={}
def mat(col,rough=.55,sheen=0,sss=0,emit=0,metal=0,coat=0):
    k=(col,rough,sheen,sss,emit,metal,coat)
    if k in _m:
        try: _m[k].name;return _m[k]
        except ReferenceError: pass
    m=bpy.data.materials.new(col);m.use_nodes=True;b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=hexc(col);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if sheen:b.inputs['Sheen Weight'].default_value=sheen
    if sss:b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(.3,.2,.15);b.inputs['Subsurface Scale'].default_value=.3
    if emit:b.inputs['Emission Color'].default_value=hexc(col);b.inputs['Emission Strength'].default_value=emit
    if coat:b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.15
    _m[k]=m;return m
def clear_mats():_m.clear()
def obj(name,verts,faces,m,smooth=True):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
    if smooth:
        for p in me.polygons:p.use_smooth=True
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);me.materials.append(m);return o
_sph={}
def sphere(loc,r,m,scale=(1,1,1),rot=(0,0,0),seg=40):
    key=(seg,m.name)
    me=_sph.get(key)
    try:
        if me:me.name
    except ReferenceError:me=None
    if not me:
        ri=seg//2;v=[(0,0,1)];f=[]
        for i in range(1,ri):
            a=math.pi*i/ri
            for j in range(seg):
                b=2*math.pi*j/seg;v.append((math.sin(a)*math.cos(b),math.sin(a)*math.sin(b),math.cos(a)))
        v.append((0,0,-1))
        for j in range(seg):f.append((0,1+j,1+(j+1)%seg))
        for i in range(ri-2):
            for j in range(seg):
                a=1+i*seg+j;b=1+i*seg+(j+1)%seg;f.append((a,a+seg,b+seg,b))
        L=len(v)-1;q=1+(ri-2)*seg
        for j in range(seg):f.append((q+j,L,q+(j+1)%seg))
        me=obj('s',v,f,m).data;bpy.data.objects.remove(next(o for o in bpy.data.objects if o.data==me));_sph[key]=me
    o=bpy.data.objects.new('s',me);bpy.context.collection.objects.link(o)
    o.location=loc;o.scale=(r*scale[0],r*scale[1],r*scale[2]);o.rotation_euler=rot;return o
def box(loc,size,m,bev=.08,rot=(0,0,0)):
    x,y,z=[s/2 for s in size]
    v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    f=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    o=obj('b',v,f,m);o.location=loc;o.rotation_euler=rot
    b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=5;b.limit_method='NONE';w=o.modifiers.new('w','WEIGHTED_NORMAL');w.keep_sharp=False;return o
def tube(pts,r,m,radii=None,cyc=False,res=8):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=res;cu.use_fill_caps=True;cu.resolution_u=16
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
    for i,p in enumerate(pts):
        b=sp.bezier_points[i];b.co=p;b.handle_left_type=b.handle_right_type='AUTO'
        b.radius=radii[i] if radii else 1
    sp.use_cyclic_u=cyc;cu.materials.append(m);o=bpy.data.objects.new('t',cu);bpy.context.collection.objects.link(o);return o
def capsule(a,b,r,m,r2=None):
    r2=r if r2 is None else r2;t=tube([a,b],r,m,[1,r2/r]);sphere(a,r,m);sphere(b,r2,m);return t
def revolve(prof,m,loc=(0,0,0),seg=96,mod=None,rot=(0,0,0)):
    v=[];f=[];n=len(prof)
    for i,(r,z) in enumerate(prof):
        for j in range(seg):
            a=2*math.pi*j/seg;rr,zz=(mod(r,z,a,i/(n-1)) if mod else (r,z));v.append((rr*math.cos(a),rr*math.sin(a),zz))
    for i in range(n-1):
        for j in range(seg):f.append((i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j))
    o=obj('r',v,f,m);o.location=loc;o.rotation_euler=rot;return o
def group(objs,loc=(0,0,0),rot=(0,0,0),s=1):
    e=bpy.data.objects.new('g',None);bpy.context.collection.objects.link(e)
    for o in objs:
        if o.parent is None:o.parent=e
    e.location=loc;e.rotation_euler=rot;e.scale=(s,s,s);return e
def grab(fn,*a,loc=(0,0,0),rot=(0,0,0),s=1,**k):
    before=set(bpy.data.objects);fn(*a,**k);return group([o for o in bpy.data.objects if o not in before],loc,rot,s)
def strip(center,width,m,thick=.03,nrm=None):
    """ribbon: center list of (Vector pos), width list, along y axis or given width dirs"""
    v=[];f=[]
    for i,(p,w) in enumerate(zip(center,width)):
        d=Vector(nrm[i]) if nrm else Vector((0,1,0));p=Vector(p)
        for k in range(7):
            t=(k/6-.5);v.append(tuple(p+d*w*t))
    for i in range(len(center)-1):
        for k in range(6):f.append((i*7+k,i*7+k+1,i*7+k+8,i*7+k+7))
    o=obj('st',v,f,m);s=o.modifiers.new('s','SOLIDIFY');s.thickness=thick;s.offset=0
    q=o.modifiers.new('q','SUBSURF');q.levels=q.render_levels=2;return o
def bow(m,md=None,big=1):
    md=md or m
    for sx in(-1,1):
        c=[];w=[];nr=[]
        for i in range(25):
            t=i/24;a=t*2*math.pi;r=math.sin(t*math.pi)
            c.append((sx*1.08*r*big,-.10*r*big,(.40*math.sin(a)*(r**.4)+.30*r)*big));w.append((.24+.62*r**.8)*big)
            nr.append(Vector((sx*.18,.80,-.56)).normalized())
        strip(c,w,m,.07*big,nr)
        c=[];w=[]
        for i in range(13):
            t=i/12;c.append((sx*(.10+.62*t+.08*math.sin(t*5))*big,(-.16-.10*math.sin(t*5))*big,(-.02-.88*t)*big));w.append((.22+.26*t)*big)
        strip(c,w,md,.05*big,[Vector((.86,.15,.48*sx)).normalized() for _ in c])
    sphere((0,-.2*big,.06*big),.23*big,m,(1,.85,1.1))
def gift(col,rib,w=1,d=1,h=.9,lid=True):
    m=mat(col,.6);r=mat(rib,.35,sheen=.3)
    box((0,0,h/2),(w,d,h),m,.05)
    if lid:box((0,0,h*.94),(w*1.07,d*1.07,h*.2),m,.04)
    k=1.085
    box((0,0,h/2),(w*.17,d*1.03,h*1.01),r,.015);box((0,0,h/2),(w*1.03,d*.17,h*1.01),r,.015)
    if lid:box((0,0,h*.945),(w*.17,d*k,h*.22),r,.015);box((0,0,h*.945),(w*k,d*.17,h*.22),r,.015)
    grab(bow,r,loc=(0,-d*.12,h*1.08),s=.46*w)
def tree(h=3,r=1.05,col='#4f9d74',snow=True,seed=1,orn=True,star=True,lights=False):
    rd=random.Random(seed);g=mat(col,.7,sheen=.3);wh=mat('#ffffff',.6,sss=.3)
    capsule((0,0,0),(0,0,h*.2),.13*r,mat('#9a6a44',.8))
    n=4
    for i in range(n):
        t=i/n;z0=h*(.13+.8*t*.82);hh=h*.40*(1-.28*t);R=r*(1-.72*t);ph=rd.random()*6
        def md(rr,z,a,u,ph=ph,R=R):
            k=1+.07*math.cos(9*a+ph)*min(1,rr/R)**2;return rr*k,z-.05*r*math.cos(9*a+ph)*(rr/R)**2
        prof=[(R*.12,z0+.06)]+[(R*x,z0+y) for x,y in[(.6,.02),(.9,-.02),(1,.03),(.98,.1)]]+[(R*(1-u)**.85*.97+.004,z0+.1+(hh-.1)*u) for u in[.08,.18,.3,.45,.6,.75,.88,.96,1]]
        revolve(prof,g,mod=md)
        if snow:
            sp=[(R*(1-u)**.85*.97*1.05+.05,z0+.1+(hh-.1)*u+.03) for u in[.30,.36,.46,.6,.75,.88,.96,1]]
            def ms(rr,z,a,u,ph=ph,R=R,hh=hh):
                k=(1-min(1,u/.35));return rr*(1+.05*k*math.sin(5*a+ph)),z-hh*k*(.10*math.sin(5*a+ph)+.05*math.sin(11*a))
            revolve(sp,wh,mod=ms)
        if orn:
            cs=['#e05a5a','#f0bd52','#fff6e8','#e05a5a']
            for j in range(5-i):
                a=-math.pi/2+ (j-(4-i)/2)*.62+rd.uniform(-.12,.12);
                sphere((R*1.0*math.cos(a),R*1.0*math.sin(a),z0+.02),.085*r*(1.05-.1*i),mat(cs[(i+j)%4],.25,coat=.6),seg=24)
    if star:
        v=[];R=.27*r
        for k in range(10):
            a=math.pi/2+k*math.pi/5;q=R if k%2==0 else R*.48;v.append((q*math.cos(a),0,q*math.sin(a)))
        v+= [(0,-.09*r,0),(0,.09*r,0)]
        f=[]
        for k in range(10):f+=[(k,(k+1)%10,10),((k+1)%10,k,11)]
        o=obj('star',v,f,mat('#ffcf5a',.35,emit=.35),False);o.location=(0,-.02,h*1.0);b=o.modifiers.new('b','BEVEL');b.width=.025;b.segments=3
def reindeer(scarf='#4f9d74'):
    br=mat('#c08552',.65,sheen=.3,sss=.15);li=mat('#f3ddc1',.65,sheen=.3);dk=mat('#6b452b',.6);an=mat('#8a5f3e',.6)
    # sitting/standing chibi, facing camera (-y)
    for sx in(-1,1):
        capsule((sx*.24,-.12,.12),(sx*.24,-.05,.62),.13,br);sphere((sx*.24,-.16,.08),.145,dk,(1,1.15,.75))
        capsule((sx*.26,.42,.12),(sx*.26,.42,.62),.13,br);sphere((sx*.26,.38,.08),.145,dk,(1,1.15,.75))
    sphere((0,.18,.88),.5,br,(1,1.2,.92));sphere((0,-.26,.82),.34,li,(.9,.6,1))
    sphere((0,-.12,1.78),.62,br,(1.04,.92,.93))
    sphere((0,-.6,1.60),.33,li,(1.12,.78,.8));sphere((0,-.86,1.70),.115,dk,(1.25,.8,.9))
    tube([(-.12,-.83,1.52),(0,-.86,1.475),(.12,-.83,1.52)],.016,dk)
    for sx in(-1,1):
        sphere((sx*.27,-.625,1.86),.088,mat('#2a1c14',.15,coat=1),(1,.55,1.2));sphere((sx*.27+.025,-.677,1.90),.028,mat('#ffffff',.3,emit=.6),seg=16)
        sphere((sx*.42,-.545,1.64),.1,mat('#f0a08c',.8),(1.1,.4,.75))
        sphere((sx*.66,-.05,2.02),.21,br,(1.25,.5,.72),(0,-sx*.45,0));sphere((sx*.69,-.14,2.02),.14,li,(1.2,.4,.66),(0,-sx*.45,0))
        tube([(sx*.24,-.05,2.26),(sx*.36,-.03,2.55),(sx*.62,-.02,2.78),(sx*.66,-.02,3.02)],.062,an,[1.15,1,.9,.7])
        tube([(sx*.36,-.03,2.55),(sx*.24,-.03,2.74),(sx*.24,-.03,2.88)],.052,an,[1,.9,.7]);tube([(sx*.55,-.02,2.72),(sx*.78,-.02,2.78),(sx*.86,-.02,2.9)],.048,an,[1,.85,.65])
        for p in[(sx*.66,-.02,3.02),(sx*.24,-.03,2.88),(sx*.86,-.02,2.9)]:sphere(p,.042,an,seg=16)
    sc=mat(scarf,.8,sheen=.6)
    tube([(.42*math.cos(a),-.06+.4*math.sin(a),1.24-.05*math.sin(-a)) for a in[i*math.pi/4 for i in range(8)]],.13,sc,cyc=True)
    strip([(.2,-.48,1.2),(.24,-.56,1.02),(.27,-.56,.82),(.29,-.53,.66)],[.22,.24,.26,.27],sc,.09,[(1,.1,0)]*4)
def candycane(h=1.4,r=.09):
    pts=[(0,0,0)]+[(0,0,h*.35*k) for k in(1,2)]+[(.08,0,h*.9),(.3,0,h*1.0),(.5,0,h*.86),(.52,0,h*.72)]
    cu=tube(pts,r,mat('#ffffff',.3,coat=.6));sc=mat('#e05a5a',.3,coat=.6)
    dg=bpy.context.evaluated_depsgraph_get()
    # stripes: short tori-ish rings along
    P=[Vector(p) for p in pts];S=[]
    from mathutils.geometry import interpolate_bezier
    b=cu.data.splines[0].bezier_points;bpy.context.view_layer.update()
    for i in range(len(b)-1):S+=interpolate_bezier(b[i].co,b[i].handle_right,b[i+1].handle_left,b[i+1].co,24)[:-1]
    L=0;nx=.05
    for i in range(len(S)-1):
        d=(S[i+1]-S[i]);L+=d.length
        if L>nx:
            nx+=.24;t=d.normalized();q=t.to_track_quat('Z','Y').to_matrix().to_4x4()
            rr=[]
            for k in range(8):
                a=k*math.pi/4;rr.append(tuple(S[i]+q.to_3x3()@Vector((math.cos(a)*r*.72,math.sin(a)*r*.72,.07*math.cos(a)))))
            tube(rr,r*.42,sc,cyc=True,res=5)
def fluff(center,R,r,m,n=70,seed=3,rx=1,ry=1,axis_tilt=0):
    rd=random.Random(seed)
    for i in range(n):
        a=2*math.pi*i/n*7+rd.random()*.5;b=rd.random()*6.28
        rr=R+r*.45*math.cos(b);x=center[0]+rx*rr*math.cos(a);y=center[1]+ry*rr*math.sin(a);z=center[2]+r*.5*math.sin(b)
        sphere((x,y,z),r*rd.uniform(.55,.8),m,seg=16)
def santahat(lean=1):
    rd=mat('#d94f4f',.75,sheen=.7);wh=mat('#fffaf2',.85,sheen=.5,sss=.3)
    pts=[(0,0,-.05),(0,0,.35),(lean*.10,0,.85),(lean*.42,-.02,1.22),(lean*.88,-.05,1.18),(lean*1.12,-.08,.86)]
    tube(pts,.92,rd,[1.02,.98,.70,.40,.2,.1],res=20)
    tube([(.97*math.cos(i*math.pi/4),.93*math.sin(i*math.pi/4),0) for i in range(8)],.2,wh,cyc=True);fluff((0,0,0),.98,.24,wh,150,ry=.96)
    c=(lean*1.14,-.1,.72);sphere(c,.2,wh);q=random.Random(5)
    for i in range(60):
        v=Vector((q.gauss(0,1),q.gauss(0,1),q.gauss(0,1))).normalized()*.19;sphere(Vector(c)+v,.075,wh,seg=14)
def antlers():
    an=mat('#9a6a44',.65,sheen=.3)
    tube([(-.95,0,-.25),(-.7,0,.18),(0,0,.36),(.7,0,.18),(.95,0,-.25)],.075,mat('#d94f4f',.6))
    for sx in(-1,1):
        tube([(sx*.42,0,.28),(sx*.52,0,.68),(sx*.86,0,.98),(sx*.92,0,1.32)],.1,an,[1.1,1,.9,.75]);tube([(sx*.53,0,.7),(sx*.38,0,.95),(sx*.40,0,1.15)],.085,an,[1,.9,.75]);tube([(sx*.76,0,.9),(sx*1.08,0,.98),(sx*1.18,0,1.14)],.08,an,[1,.85,.7])
        for p in[(sx*.92,0,1.32),(sx*.40,0,1.15),(sx*1.18,0,1.14)]:sphere(p,.066,an,seg=16)
    holly(loc=(0,-.1,.4),s=.55)
def holly(loc,s=1,rot=0):
    def f():
        g=mat('#3f8a63',.45,coat=.3)
        for a in(.35,math.pi-.35):
            n=26;v=[(0,0,0)];
            pts=[]
            for i in range(n):
                t=2*math.pi*i/n;rx=.52*math.cos(t);rz=.26*math.sin(t)*(1+.0*t);k=1+.14*abs(math.cos(t*3.5))**3 if i%4 else 1.16
                x=.58+rx;pts.append((x,-.07*math.sin(x*3)-.05,rz*k))
            c=[(.58,-.13,0)]+pts;o=obj('leaf',c,[(0,i+1,(i+1)%n+1) for i in range(n)],g);o.rotation_euler=(0,-a,0);q=o.modifiers.new('s','SOLIDIFY');q.thickness=.05
        for p in[(-.11,-.16,.02),(.12,-.17,.05),(0,-.18,-.12)]:sphere(p,.13,mat('#d94f4f',.2,coat=.8),seg=24)
    return grab(f,loc=loc,s=s,rot=(0,rot,0))
def light(loc,target,size,power,col='#ffffff'):
    l=bpy.data.lights.new('a','AREA');l.energy=power;l.size=size;l.color=hexc(col)[:3];o=bpy.data.objects.new('a',l);bpy.context.collection.objects.link(o)
    o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
def camera(loc,target,width,dist_lens=85,shift=(0,0)):
    c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(o);o.location=loc
    d=(Vector(target)-Vector(loc));o.rotation_euler=d.to_track_quat('-Z','Y').to_euler();c.sensor_width=36;c.lens=36*d.length/width;c.shift_x,c.shift_y=shift;bpy.context.scene.camera=o;return o
def render(p):bpy.context.scene.render.filepath=p;bpy.ops.render.render(write_still=True)

def text(t,size,m,loc,rot=(math.pi/2,0,0),ext=.02):
    cu=bpy.data.curves.new('x','FONT');cu.body=t;cu.size=size;cu.extrude=ext;cu.bevel_depth=.004;cu.align_x='CENTER';cu.align_y='CENTER'
    cu.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc');cu.materials.append(m)
    o=bpy.data.objects.new('x',cu);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=rot;return o
def cabin():
    wall=mat('#f6e3c8',.7);rf=mat('#cf5148',.6);sn=mat('#ffffff',.6,sss=.3);wd=mat('#9a6a44',.7);gl=mat('#ffd98a',.4,emit=2.2)
    box((0,0,.62),(2.1,1.5,1.24),wall,.05)
    for y0,y1,z,mm,ov,th in[(0,0,0,rf,.22,.13),(0,0,.12,sn,.25,.17)]:
        for sy in(-1,1):
            o=box((0,sy*.47,1.62+z),(2.1+ov*2,1.22,th),mm,th*.45,rot=(sy*-.62,0,0))
    # gable ends
    for sx in(-1,1):
        v=[(sx*1.02,-.75,1.2),(sx*1.02,.75,1.2),(sx*1.02,0,1.76)];obj('g',v,[(0,1,2)],wall,False)
    for i in range(9):sphere((-1.2+.3*i,-1.0,1.33-.02*(i%2)),.12,sn,(1.35,1,.95),seg=20)
    box((0,-.76,.44),(.46,.06,.86),wd,.03);sphere((.14,-.81,.44),.035,mat('#ffcf5a',.3))
    tube([(.13*math.cos(i*math.pi/4),-.82,.62+.13*math.sin(i*math.pi/4)) for i in range(8)],.05,mat('#3f8a63',.8),cyc=True);sphere((0,-.87,.50),.045,mat('#d94f4f',.3))
    for x in(-.66,.66):
        box((x,-.755,.62),(.5,.05,.5),wd,.02);box((x,-.775,.62),(.4,.05,.4),gl,.01);box((x,-.8,.62),(.035,.03,.42),wd,.005);box((x,-.8,.62),(.42,.03,.035),wd,.005)
        box((x,-.82,.36),(.56,.12,.07),sn,.03)
    box((0,-1.12,1.18),(1.5,.09,.40),wd,.05);text('서구밥상',.30,mat('#fff6e4',.5,emit=.25),(0,-1.18,1.17))
def snowground(yf=-7,yb=9,xw=16,amp=.25,seed=2):
    n=150;k=110;v=[];f=[]
    for j in range(k+1):
        for i in range(n+1):
            x=-xw/2+xw*i/n;y=yf+(yb-yf)*j/k
            z=amp*(math.sin(x*.55+seed)+.5*math.sin(x*1.1+y*.6))*max(0,min(1,(y+1.5)/3))*.8 - .012*max(0,-y-1)**2
            if y>2.5:z-=.12*(y-2.5)**2
            v.append((x,y,z))
    for j in range(k):
        for i in range(n):a=j*(n+1)+i;f.append((a,a+1,a+n+2,a+n+1))
    return obj('gr',v,f,mat('#ffffff',.75,sss=.25))
def pine(length=5,seed=4,sag=.25,r=.26,orn=True,x0=0):
    """garland along x"""
    rd=random.Random(seed);g=[mat(c,.6) for c in('#3f8a63','#4f9d74','#357a56')]
    me=[]
    for mm in g:
        o=revolve([(.028,0),(.024,.5),(.004,1)],mm,seg=6);me.append(o.data);bpy.data.objects.remove(o)
    N=int(length*330)
    for i in range(N):
        t=rd.random();x=-length/2+length*t;z=-sag*4*t*(1-t)
        a=rd.random()*6.283;d=Vector((rd.choice((-1,1))*rd.uniform(.35,.9),math.cos(a),math.sin(a))).normalized()
        if d.y>.5:d.y*=-1
        o=bpy.data.objects.new('n',rd.choice(me));bpy.context.collection.objects.link(o);o.location=(x,0,z);o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');q=r*rd.uniform(1.1,1.7);o.scale=(q*1.1,q*1.1,q)
    if orn:
        cs=['#d94f4f','#f0bd52','#fff6e8'];m=int(length*1.5)
        for i in range(m):
            t=(i+.5)/m;sphere((-length/2+length*t,-.27,-sag*4*t*(1-t)-.10*(i%2)),.125,mat(cs[i%3],.22,coat=.7,emit=0),seg=28)

def riceball(loc,r,m,n=800,seed=1,scale=(1,1,1),zmin=-2):
    sphere(loc,r*.96,m,scale);rd=random.Random(seed)
    for i in range(n):
        z=1-2*(i+.5)/n;a=i*2.399963
        if z<zmin:continue
        q=math.sqrt(1-z*z);v=Vector((q*math.cos(a),q*math.sin(a),z))
        t=v.cross(Vector((rd.gauss(0,1),rd.gauss(0,1),rd.gauss(0,1)))).normalized()
        o=sphere(Vector(loc)+Vector((v.x*scale[0],v.y*scale[1],v.z*scale[2]))*r,.052,m,(1,.52,.52),seg=12);o.rotation_mode='QUATERNION';o.rotation_quaternion=t.to_track_quat('X','Z')
def ricebowl(col='#d94f4f'):
    c=mat(col,.18,coat=.8);w=mat('#fffaf0',.2,coat=.6);rc=mat('#ffffff',.5,emit=.05)
    revolve([(.001,.0),(.42,0),(.44,.1),(.46,.13),(.75,.28),(.98,.55),(1.08,.92),(1.10,.98),(1.06,1.0),(1.02,.94),(.9,.6),(.5,.3),(.001,.25)],c)
    tube([(1.095*math.cos(i*math.pi/4),1.095*math.sin(i*math.pi/4),.965) for i in range(8)],.035,w,cyc=True)
    for i in range(16):
        a=i*math.pi/8;sphere((1.03*math.cos(a),1.03*math.sin(a),.70),.055,w,seg=16)
    riceball((0,0,.82),.95,rc,1900,2,(1,1,.55),zmin=-.05)
    riceball((0,-.05,1.62),.52,rc,760,3);riceball((0,-.08,2.32),.40,rc,520,4)
    k=mat('#2a1c14',.2,coat=1)
    for sx in(-1,1):sphere((sx*.15,-.475,2.40),.055,k,seg=20);sphere((sx*.27,-.40,2.27),.07,mat('#f5a08e',.8),(1,.4,.75),seg=20)
    tube([(0,-.47,2.31),(.02,-.66,2.27),(.03,-.80,2.25)],.055,mat('#f08a3c',.5),[1.1,.7,.2])
    tube([(-.09,-.475,2.2),(0,-.495,2.165),(.09,-.475,2.2)],.014,k)
    for z in(1.80,1.60,1.42):sphere((0,-.05-math.sqrt(max(.01,.55**2-(z-1.62)**2)),z),.05,mat('#3f8a63',.4),seg=20)
    sc=mat('#4f9d74',.8,sheen=.5);tube([(.35*math.cos(i*math.pi/4),-.06+.35*math.sin(i*math.pi/4),2.0) for i in range(8)],.095,sc,cyc=True);strip([(.2,-.40,1.98),(.26,-.50,1.82),(.29,-.54,1.62)],[.17,.19,.2],sc,.07,[(1,.1,0)]*3)
    grab(santahat,loc=(.02,-.05,2.60),rot=(.05,.12,0),s=.33)
    st=mat('#8a5f3e',.7)
    for sx,e in((-1,.35),(1,.5)):tube([(sx*.46,-.1,1.7),(sx*.75,-.16,1.86+e*.2),(sx*.98,-.2,2.0+e*.3)],.03,st)
def plate(col,food,r=.62):
    c=mat(col,.2,coat=.7);revolve([(.001,0),(.4,0),(.42,.05),(.62,.12),(.66,.17),(.62,.18),(.4,.1),(.001,.09)],c);rd=random.Random(len(food))
    if food=='kimchi':
        for i in range(34):
            a=rd.random()*6.28;q=rd.random()**.6*.42;b=box((q*math.cos(a),q*math.sin(a),.13+rd.random()*(.42-.7*q)),(.26,.19,.06),mat(rd.choice(['#e0503a','#e8765a','#f5cfae','#d23f2e']),.3,coat=.6),.025,(rd.uniform(-.5,.5),rd.uniform(-.5,.5),a))
    if food=='egg':
        for i in range(6):
            b=revolve([(.001,0),(.13,0),(.15,.03),(.15,.13),(.13,.16),(.001,.16)],mat('#ffd76b',.5),seg=32);b.location=(-.27+.27*(i%3),-.13+.27*(i//3),.13);b.rotation_euler=(.25,0,0)
            for t in range(5):sphere((-.27+.27*(i%3)+.07*math.cos(t*1.25),-.15+.27*(i//3)+.07*math.sin(t*1.25),.295),.02,mat(['#4f9d74','#e8765a'][t%2],.5),seg=10)
    if food=='cookie':
        for i,(x,y) in enumerate([(-.22,-.1),(.2,-.12),(0,.16)]):
            g=[];ck=mat('#d99a5b',.7)
            sphere((x,y,.42),.13,ck,(1,.45,1));sphere((x,y,.25),.14,ck,(1,.45,1.1))
            for sx in(-1,1):capsule((x+sx*.05,y,.28),(x+sx*.19,y,.34),.05,ck);capsule((x+sx*.05,y,.2),(x+sx*.10,y,.1),.055,ck);sphere((x+sx*.05,y-.06,.44),.018,mat('#fff',.5),seg=10) if False else sphere((x+sx*.05,y-.06,.44),.02,mat('#ffffff',.5),seg=10)
            for z in(.28,.2):sphere((x,y-.065,z),.022,mat('#d94f4f',.3),seg=10)
