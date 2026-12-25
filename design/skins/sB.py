import sys;sys.path.insert(0,'/home/claude/work/r')
from lib import *
S=float(sys.argv[1]);n=int(sys.argv[2]);out=sys.argv[3];layer=sys.argv[4]
s=reset(int(430*S),int(236*S),n)
if layer=='front':
    cr=mat('#fff6e8',.7);dot=mat('#f3d9bf',.7);r=mat('#d94f4f',.4,sheen=.4);g=mat('#4f9d74',.4,sheen=.4)
    box((0,1.2,1.0),(9.5,2.4,2.0),cr,.10);box((0,1.2,2.06),(9.8,2.7,.52),cr,.12)
    box((-3.55,1.2,1.0),(.62,2.46,2.02),r,.03);box((-3.55,1.2,2.06),(.62,2.77,.55),r,.03)
    box((-3.55,1.2,1.0),(.14,2.48,2.02),g,.02);box((-3.55,1.2,2.06),(.14,2.79,.56),g,.02)
    grab(bow,r,loc=(-3.55,.25,2.72),s=1.12)
    holly((-3.5,-.30,2.42),.62)
    grab(pine,6.6,seed=4,sag=.16,r=.25,loc=(1.35,-.22,2.42))
    grab(gift,'#4f9d74','#ffe9c9',.75,.75,.62,loc=(4.35,-1.0,0),rot=(0,0,-.3),s=.8)
    p=obj('pl',[(-40,-40,0),(40,-40,0),(40,40,0),(-40,40,0)],[(0,1,2,3)],cr);p.is_shadow_catcher=True
else:
    grab(reindeer,loc=(.75,2.9,1.22),rot=(0,0,.12),s=.98)
    grab(tree,h=1.9,r=.72,seed=1,loc=(-1.05,4.2,1.25),star=False)
    grab(tree,h=2.3,r=.8,seed=9,orn=False,star=False,loc=(4.6,4.6,1.1))
light((-6,-8,8),(0,0,1.2),5,560,'#fff3e6');light((8,-6,5),(0,0,1),6,170,'#ffe9ea');light((3,8,7),(0,0,2),5,260,'#fff2e0')
camera((0,-16,4.4),(0,0,2.12),10.5)
render(out)
