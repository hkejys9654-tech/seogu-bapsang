import sys
from PIL import Image,ImageDraw,ImageFilter
R='/home/claude/work/r/';H='/home/claude/seogu-bapsang/assets/haeon/'
suf,S=sys.argv[1],float(sys.argv[2])
hat0=Image.open(R+'hat.png').convert('RGBA');hat0=hat0.crop(hat0.getbbox())
def mascot(pose,h,hat):  # h css px; hat=(cx,cy,w,rot) in fraction of mascot size
    m=Image.open(H+pose+'.webp').convert('RGBA');W0,H0=m.size;k=h*S/H0
    m=m.resize((round(W0*k),round(H0*k)),Image.LANCZOS);pad=round(.35*m.height)
    c=Image.new('RGBA',(m.width+2*pad,m.height+2*pad));c.paste(m,(pad,pad))
    cx,cy,w,rot=hat;w=round(w*m.width);t=hat0.resize((w,round(hat0.height*w/hat0.width)),Image.LANCZOS)
    big=Image.new('RGBA',(w*2,w*2));big.paste(t,(w//2,w-t.height//2));big=big.rotate(rot,Image.BICUBIC)
    c.alpha_composite(big,(max(0,round(pad+cx*m.width-w)),max(0,round(pad+cy*m.height-w))));return c,pad
def put(dst,im,pad,x,y,h,shadow=None):
    if shadow:
        sh=Image.new('RGBA',dst.size);d=ImageDraw.Draw(sh);cx,cy,rx,ry=[v*S for v in shadow];d.ellipse((cx-rx,cy-ry,cx+rx,cy+ry),fill=(110,105,140,95));dst.alpha_composite(sh.filter(ImageFilter.GaussianBlur(4*S)))
    dst.alpha_composite(im,(round(x*S)-pad,round(y*S)-pad)) if round(x*S)-pad>=0 and round(y*S)-pad>=0 else dst.paste(im,(round(x*S)-pad,round(y*S)-pad),im)
def layer(im,pad,x,y,size):
    l=Image.new('RGBA',size);l.paste(im,(round(x*S)-pad,round(y*S)-pad));return l
A=Image.open(R+f'A_{suf}.png').convert('RGBA');m,p=mascot('laugh',118,(.53,.035,.66,4))
sh=Image.new('RGBA',A.size);d=ImageDraw.Draw(sh);d.ellipse([v*S for v in(322,147,384,157)],fill=(95,95,135,110));A.alpha_composite(sh.filter(ImageFilter.GaussianBlur(4*S)));A.alpha_composite(layer(m,p,312,36,A.size));A.save(R+'heroA.png')
B=Image.open(R+f'Bb_{suf}.png').convert('RGBA');m,p=mascot('wave',122,(.50,.045,.40,4));B.alpha_composite(layer(m,p,284,30,B.size));B.alpha_composite(Image.open(R+f'Bf_{suf}.png').convert('RGBA'));B.save(R+'heroB.png')
C=Image.open(R+f'C_{suf}.png').convert('RGBA')
import numpy as np
m,p=mascot('thumbs',116,(.52,.035,.44,4));l=layer(m,p,292,22,C.size)
# 테이블 뒤에 서 있도록: 테이블 상판 뒤쪽 선 아래는 가림
back=Image.new('RGBA',C.size);back.alpha_composite(l);back.alpha_composite(C);back.save(R+'heroC.png')
o=Image.new('RGBA',(A.width,A.height*3+20),'#f8e9da')
for i,x in enumerate((A,B,back)):o.alpha_composite(x,(0,i*(A.height+10)))
o.convert('RGB').resize((860,round(o.height*860/o.width))).save(R+'t.jpg',quality=92)
