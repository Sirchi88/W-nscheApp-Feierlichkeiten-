from PIL import Image, ImageDraw, ImageFilter
import pathlib; src=pathlib.Path(__file__).parent/'familie.jpg'
im=Image.open(src).convert('RGB')
x0,y0,x1,y1=536,441,594,478
W,H=x1-x0,y1-y0
S=4
patch=Image.new('RGB',(W,H))
px=im.load(); pp=patch.load()
for x in range(W):
    top=px[x0+x,y0]; bot=px[x0+x,y1]
    for y in range(H):
        t=y/(H-1)
        pp[x,y]=tuple(int(top[i]*(1-t)+bot[i]*t) for i in range(3))
patch=patch.filter(ImageFilter.GaussianBlur(1.2)).resize((W*S,H*S),Image.LANCZOS)
d=ImageDraw.Draw(patch)
# closed lid arc (smile-shaped), coords in original space relative to patch
def P(x,y): return (x*S,y*S)
pts=[]
import math
cx,cy=561-x0,462-y0
for i in range(41):
    t=i/40
    x=(543-x0)+t*((582-x0)-(543-x0))
    y=cy+ 5*math.sin(math.pi*t) - 1.5*t
    pts.append(P(x,y))
d.line(pts,fill=(58,34,22),width=int(2.4*S),joint='curve')
# lashes at outer end
ex,ey=pts[-1]
for dx,dy in [(4,-3),(5,0),(4,2.5)]:
    d.line([ (ex-1.5*S,ey), (ex+dx*S,ey+dy*S)],fill=(58,34,22),width=int(1.6*S))
patch=patch.resize((W,H),Image.LANCZOS)
# soft mask
mask=Image.new('L',(W,H),0)
ImageDraw.Draw(mask).ellipse((2,2,W-2,H-2),fill=255)
mask=mask.filter(ImageFilter.GaussianBlur(3))
rgba=patch.convert('RGBA'); rgba.putalpha(mask)
rgba.save(pathlib.Path(__file__).parent/'caro-zwinkern.png')


print(x0,y0,W,H)
