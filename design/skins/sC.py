import sys;sys.path.insert(0,'/home/claude/work/r')
from lib import *
S=float(sys.argv[1]);n=int(sys.argv[2]);out=sys.argv[3]
s=reset(int(430*S),int(236*S),n)
cl=mat('#fff7ea',.85,sheen=.3);rd=mat('#d94f4f',.7,sheen=.4);gr=mat('#4f9d74',.7,sheen=.4)
# table cloth top (gingham strips) + front drape with soft folds
def cloth():
    m=bpy.data.materials.new('ging');m.use_nodes=True;nt=m.node_tree;b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Roughness'].default_value=.85
    geo=nt.nodes.new('ShaderNodeNewGeometry');sep=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(geo.outputs['Position'],sep.inputs[0])
    def stripe(o):
        a=nt.nodes.new('ShaderNodeMath');a.operation='MULTIPLY';a.inputs[1].default_value=1.25;nt.links.new(o,a.inputs[0])
        f=nt.nodes.new('ShaderNodeMath');f.operation='FRACT';nt.links.new(a.outputs[0],f.inputs[0]);g=nt.nodes.new('ShaderNodeMath');g.operation='GREATER_THAN';g.inputs[1].default_value=.5;nt.links.new(f.outputs[0],g.inputs[0]);return g.outputs[0]
    ad=nt.nodes.new('ShaderNodeMath');ad.operation='ADD';nt.links.new(stripe(sep.outputs[0]),ad.inputs[0]);nt.links.new(stripe(sep.outputs[1]),ad.inputs[1])
    d=nt.nodes.new('ShaderNodeMath');d.operation='DIVIDE';d.inputs[1].default_value=2;nt.links.new(ad.outputs[0],d.inputs[0])
    r=nt.nodes.new('ShaderNodeValToRGB');r.color_ramp.interpolation='CONSTANT';e=r.color_ramp.elements;e[0].color=hexc('#fff7ea');e[1].position=.75;e[1].color=hexc('#d94f4f');x=e.new(.25);x.color=hexc('#ee9a92')
    nt.links.new(d.outputs[0],r.inputs[0]);nt.links.new(r.outputs[0],b.inputs['Base Color']);return m
box((0,1.6,-.1),(12.5,3.9,.2),cloth(),.09)
v=[];f=[];n1=260;k=30
for j in range(k+1):
    t=j/k
    for i in range(n1+1):
        x=-6.2+12.4*i/n1;v.append((x,-.36-.05*t-(.05+.10*t)*math.sin(x*3.1)*t,-.06-2.35*t-.16*t**6*abs(math.sin(x*2.05))))
for j in range(k):
    for i in range(n1):a=j*(n1+1)+i;f.append((a,a+1,a+n1+2,a+n1+1))
o=obj('dr',v,f,cl);q=o.modifiers.new('s','SOLIDIFY');q.thickness=.04
grab(pine,10.4,seed=6,sag=.0,r=.19,loc=(0,-.50,-.10))
grab(ricebowl,loc=(.35,1.0,0),s=.86)
grab(plate,'#fffaf0','kimchi',loc=(-1.75,.75,0),s=1.12);grab(plate,'#4f9d74','egg',loc=(1.95,.6,0),s=1.0)
grab(plate,'#fffaf0','cookie',loc=(-3.45,1.0,0),s=1.15)
grab(tree,h=1.35,r=.5,seed=1,star=False,loc=(-4.85,1.9,0));
grab(gift,'#d94f4f','#fff1dc',.62,.62,.5,loc=(4.85,.55,0),rot=(0,0,-.3))
light((-6,-7,8),(0,0,.6),5,520,'#fff3e6');light((8,-5,5),(0,0,1),6,150,'#ffe9ea');light((3,8,5),(0,0,1),5,260,'#fff2e0')
light((0,-12,2),(0,0,-1),7,260,'#fff6ec')
camera((0,-15,5.4),(0,0,.35),10.5)
render(out)
