import sys;sys.path.insert(0,'/home/claude/work/r')
from lib import *
S=float(sys.argv[1]);n=int(sys.argv[2]);out=sys.argv[3]
s=reset(int(430*S),int(236*S),n)
def ridge(y,base,amp,col,seed,peak=None):
    v=[];f=[];N=220
    for i in range(N+1):
        x=-14+28*i/N;z=base+amp*(math.sin(x*.42+seed)*.55+math.sin(x*.95+seed*2)*.28+math.sin(x*2.3+seed*3)*.1)
        if peak:z+=peak[1]*math.exp(-((x-peak[0])/peak[2])**2)
        for k in range(6):
            t=k/5;v.append((x,y-t*2.2,z-(z+4)*t**1.6))
    for i in range(N):
        for k in range(5):a=i*6+k;f.append((a,a+1,a+7,a+6))
    obj('ri',v,f,mat(col,.85))
ridge(16,-1.75,.7,'#ffd3bd',1.2,(4.6,1.5,4.0));ridge(12,-1.75,.6,'#f7b9ab',3.1,(-5,.9,2.8));ridge(8,-1.25,.42,'#d9a3b0',5.3,(5.5,.55,2.6))
sun=sphere((.55,20,-.75),1.75,mat('#ff7d52',.6,emit=1.1))
def cloud(x,y,z,s0,seed,m):
    rd=random.Random(seed)
    for i in range(16):
        a=rd.uniform(-1,1);sphere((x+a*1.5*s0,y+rd.uniform(-.25,.25)*s0,z+rd.uniform(-.05,.16)*s0+.22*s0*(1-a*a)),s0*rd.uniform(.30,.52)*(1.05-.45*abs(a)),m,(1.15,.9,.82),seg=28)
wh=mat('#ffffff',.8,sss=.25)
for i,(x,y,z,c) in enumerate([(-5.2,5,-.75,1.1),(-1.0,6,-.95,.9),(5.2,5.5,-.7,1.05),(2.6,6.4,-.95,.85)]):cloud(x,y,z,c,i,wh)
# 서석대 주상절리: 육각 돌기둥
rd=random.Random(7);st=[mat(c,.8) for c in('#d3c0b0','#c7b2a2','#dfd0c2')]
def hexcol(x,y,h,r):
    v=[(r*math.cos(i*math.pi/3+.2),r*math.sin(i*math.pi/3+.2),z) for z in(-1.6,h) for i in range(6)]
    f=[tuple(range(5,-1,-1)),tuple(range(6,12))]+[(i,(i+1)%6,(i+1)%6+6,i+6) for i in range(6)]
    o=obj('h',v,f,rd.choice(st),True);o.location=(x,y,0);b=o.modifiers.new('b','BEVEL');b.width=.05;b.segments=3;b.limit_method='ANGLE';w=o.modifiers.new('w','WEIGHTED_NORMAL')
    sn=[(r*.93*math.cos(i*math.pi/3+.2),r*.93*math.sin(i*math.pi/3+.2),z) for z in(h-.01,h+.07) for i in range(6)]
    q=obj('sn',sn,f,wh,True);q.location=(x,y,0);b=q.modifiers.new('b','BEVEL');b.width=.05;b.segments=4;b.limit_method='ANGLE';q.modifiers.new('w','WEIGHTED_NORMAL')
r=.36;dx=r*1.76
for j in range(4):
    for i in range(18):
        x=-5.6+i*dx+(j%2)*dx/2;y=.2+j*r*1.53
        h=.02+.10*j+rd.uniform(-.08,.08)
        if x<-3.6:h+=.35*min(1,(-3.6-x)/1.2)
        if j==3:h+=rd.uniform(0,.35)
        hexcol(x,y,h,r)
# 붉은 양
def lamb():
    wool=mat('#ee8f7c',.9,sheen=.6,sss=.15);fc=mat('#fff0df',.6,sheen=.3);dk=mat('#6b4436',.6);rr=random.Random(3)
    for sx in(-1,1):
        for y in(-.18,.36):capsule((sx*.24,y,.1),(sx*.24,y,.5),.095,fc);sphere((sx*.24,y-.03,.06),.11,dk,(1,1.15,.75))
    sphere((0,.12,.82),.52,wool,(1,1.15,.9))
    for i in range(170):
        z=1-2*(i+.5)/170;a=i*2.399963;q=math.sqrt(1-z*z);sphere((.52*q*math.cos(a),.12+.6*q*math.sin(a),.82+.47*z),rr.uniform(.12,.165),wool,seg=16)
    sphere((0,-.42,1.42),.43,fc,(.98,.9,1.02))
    for i in range(75):
        z=rr.uniform(.15,1);a=i*2.399963;q=math.sqrt(1-z*z);
        p=(.44*q*math.cos(a),-.34+.40*q*math.sin(a),1.46+.46*z)
        if p[1]<-.55 and p[2]<1.70:continue
        sphere(p,rr.uniform(.10,.14),wool,seg=16)
    for sx in(-1,1):
        sphere((sx*.50,-.36,1.42),.15,fc,(1.35,.55,.7),(0,sx*.45,0));sphere((sx*.175,-.80,1.46),.062,mat('#2a1c14',.15,coat=1),(1,.55,1.2),seg=24);sphere((sx*.175+.02,-.838,1.49),.02,mat('#ffffff',.3,emit=.6),seg=12)
        sphere((sx*.28,-.74,1.32),.07,mat('#f59a88',.8),(1.1,.4,.7),seg=20)
        h=mat('#e9c78f',.5);pts=[(sx*(.36+.17*math.cos(t)),-.34-.05*k,1.60+.17*math.sin(t)) for k,t in enumerate([2.0,1.1,.2,-.8,-1.9,-2.9])];tube(pts,.072,h,[1.15,1.05,.95,.8,.6,.35])
    sphere((0,-.835,1.34),.045,dk,(1.3,.7,.85),seg=20);tube([(-.06,-.80,1.265),(0,-.815,1.235),(.06,-.80,1.265)],.012,dk)
    # 복주머니 목걸이
    tube([(.33*math.cos(i*math.pi/4),-.36+.30*math.sin(i*math.pi/4),1.06) for i in range(8)],.035,mat('#4f86c6',.6),cyc=True)
    g=mat('#ffcf5a',.35,emit=.1);sphere((0,-.76,.90),.12,g,seg=28);tube([(-.075,-.862,.885),(.075,-.862,.885)],.012,dk)
grab(lamb,loc=(-2.25,.35,.34),rot=(0,0,.18),s=.98)
# 2027
cols=['#e8654f','#f2b24a','#5f9fd8','#58ab82']
for i,ch in enumerate('2027'):
    o=text(ch,2.55,mat(cols[i],.35,coat=.5),(-.92+i*.92,-.1,1.02+.06*(i%2)),rot=(math.pi/2-.08,(-.06,.05,-.04,.07)[i],0),ext=.2);o.data.bevel_depth=.05;o.data.bevel_resolution=5
# 앞쪽 구름바다 (글자 자리)
for i in range(11):cloud(-5.6+i*1.12,-1.25-.25*(i%2),-.52-.10*(i%3),.74,20+i,wh)
p=obj('fl',[(-20,-9,-.62),(20,-9,-.62),(20,-1.3,-.50),(-20,-1.3,-.50)],[(0,1,2,3)],mat('#ffffff',.9))
light((-6,-7,8),(0,0,.6),5,500,'#fff1e4');light((8,-5,5),(0,0,1),6,170,'#ffe3dd');light((-1,14,5),(0,0,1),5,420,'#ffc9a0')
camera((0,-15,4.6),(0,0,.72),10.5)
render(out)
