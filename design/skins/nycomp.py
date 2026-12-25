import sys
from PIL import Image,ImageDraw,ImageFilter
S=float(sys.argv[2]);R='/home/claude/work/r/'
A=Image.open(R+f'ny_{sys.argv[1]}.png').convert('RGBA')
m=Image.open('/home/claude/seogu-bapsang/assets/haeon/jump.webp').convert('RGBA');h=round(112*S);m=m.resize((round(m.width*h/m.height),h),Image.LANCZOS)
sh=Image.new('RGBA',A.size);d=ImageDraw.Draw(sh);d.ellipse([v*S for v in(322,140,392,151)],fill=(110,85,95,95));A.alpha_composite(sh.filter(ImageFilter.GaussianBlur(4*S)))
A.alpha_composite(m,(round(303*S),round(26*S)));A.save(R+'heroNY.png')
W,H=A.size;g=Image.new('RGBA',(1,H))
for y in range(H):
    t=min(1,y/(H*.6));a=(253,226,196);b=(255,241,226);g.putpixel((0,y),tuple(int(a[k]+(b[k]-a[k])*t) for k in range(3))+(255,))
b=g.resize((W,H));b.alpha_composite(A);b.convert('RGB').save(R+'ny_t.jpg')
