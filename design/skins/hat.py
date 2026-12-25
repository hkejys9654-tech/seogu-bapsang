import sys;sys.path.insert(0,'/home/claude/work/r')
from lib import *
s=reset(700,560,int(sys.argv[1]));grab(santahat,lean=1)
light((-6,-7,8),(0,0,.6),5,520,'#fff3e6');light((8,-5,5),(0,0,1),6,170,'#ffe9ea');light((3,8,5),(0,0,1),5,260,'#fff2e0')
camera((0,-12,1.6),(.1,0,.5),3.3);render(sys.argv[2])
