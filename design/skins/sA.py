import sys;sys.path.insert(0,'/home/claude/work/r')
from lib import *
S=float(sys.argv[1]);n=int(sys.argv[2]);out=sys.argv[3]
s=reset(int(430*S),int(236*S),n)
snowground()
grab(cabin,loc=(-3.7,.7,.06),rot=(0,0,.26),s=.86)
grab(tree,h=1.7,r=.62,seed=3,orn=False,star=False,loc=(-5.1,2.3,.05));grab(tree,h=1.5,r=.55,seed=5,orn=False,star=False,loc=(-2.2,2.6,.1))
grab(tree,h=2.75,r=1.0,seed=1,loc=(.85,1.3,0));grab(tree,h=1.9,r=.7,seed=8,orn=False,star=False,loc=(2.35,3,0));grab(tree,h=2.2,r=.75,seed=9,orn=False,star=False,loc=(5.0,2.7,0))
grab(reindeer,loc=(-1.25,.1,.02),rot=(0,0,.22),s=.62)
grab(gift,'#fff1dc','#d94f4f',.8,.8,.62,loc=(.25,-.1,0),rot=(0,0,.35));grab(gift,'#4f9d74','#ffe9c9',.55,.55,.5,loc=(.98,-.35,0),rot=(0,0,-.3));grab(gift,'#d94f4f','#fff1dc',.5,.5,.42,loc=(1.55,.15,0),rot=(0,0,.2))
grab(candycane,loc=(-2.35,-.25,-.05),rot=(0,-.12,0),s=.62)
light((-6,-7,8),(0,0,.6),5,520,'#fff3e6');light((8,-5,5),(0,0,1),6,150,'#ffe9ea');light((3,8,5),(0,0,1),5,260,'#fff2e0')
camera((0,-15,4.6),(0,0,.72),10.5)
render(out)
