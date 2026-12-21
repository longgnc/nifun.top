"""Model Tingwan in Blender. Facial anatomy and pigments are entirely procedural."""
from pathlib import Path
from math import pi, sin, cos, exp, sqrt, tau
import bpy,bmesh,random
from mathutils import Vector as V
from collections import defaultdict
from bisect import bisect
random.seed(416)
bpy.ops.wm.read_factory_settings(use_empty=True)
root=Path(__file__).resolve().parents[2]
out=root.parent/'output/NifunGarden'
out.mkdir(exist_ok=True,parents=True)
palette={'ivory':'f8e8cb','collar':'fffaf2','cuff':'123642','jade':'177776','teal':'14605f','lining':'266965',
 'rust':'9e2118','red':'db3822','coral':'ee7b42','thread':'f7c376','gold':'cc8534','pale':'ffe5a5','skin':'edb599','face':'ffffff',
 'chestnut':'241517','light':'492628','black':'130e13','iris':'195961','boot':'201a25','alloy':'91c7cc','edge':'d6faff','blue':'0f6678','rune':'56efed'}
data=defaultdict(lambda:[[],[],[]])
groups={'body':(0,.91,0),'head':(0,1.395,-.006),'hair':(0,1.569,-.058),'tails':(0,1.063,-.108),'sword':(0,0,0),'tassel':(0,-.061,-1.05)}
def add(m,vs,fs,colors=None):
    p,f,c=data[group,m]
    base=len(p)
    p.extend(vs)
    f.extend(tuple(i+base for i in face) for face in fs)
    if colors:c.extend(colors)
def strip(m,rows,cap=True,colors=None):
    vs=[v for row in rows for v in row]
    n=len(rows[0])
    fs=[]
    for i in range(len(rows)-1):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n
            fs.append((a,b,b+n,a+n))
    if cap:
        fs.extend([tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))])
    add(m,vs,fs,colors)
def loft(m,keys,n=32,fold=0):
    rows=[]
    for x,y,z,w,d in keys:
        row=[]
        for i in range(n):
            t=i*tau/n
            k=1+fold*(.66*sin(t*11+y)+.34*cos(t*16-y*7))
            row.append((x+w*k*sin(t),y,z+d*k*cos(t)))
        rows.append(row)
    strip(m,rows)
def oval(m,p,r,n=14,q=10):
    x,y,z=p;w,h,d=r
    loft(m,[(x,y+h*sin(t),z,w*cos(t),d*cos(t))for t in [(i/q-.5)*(pi-.045) for i in range(q+1)]],n)
def cord(m,coords,r,n=8,flat=1):
    rows=[]
    for i,p in enumerate(coords):
        d=(V(coords[min(i+1,len(coords)-1)])-V(coords[max(0,i-1)])).normalized()
        if not i:u=d.orthogonal().normalized()
        else:u=(u-d*d.dot(u)).normalized()
        v=d.cross(u)
        radius=r[i] if isinstance(r,list) else r
        rows.append([V(p)+radius*(u*cos(j*tau/n)+v*flat*sin(j*tau/n)) for j in range(n)])
    strip(m,rows)
def bloom(x,y,z,s):
    for i in range(5):
        a=i*tau/5
        oval('red',(x+cos(a)*s,y+sin(a)*s,z),(.84*s,.84*s,.48*s),9,5)
    oval('pale',(x,y,z-s*.46),(.62*s,.62*s,.56*s),9,6)

group='head'
# Head sculpt. Positions below are in millimetres relative to the chin.
# All exposed skin, eyes, lashes, brows and lips are generated from geometry.
palette.update(face='ffffff',sclera='ecdcdc',limbus='251516',pupil='120d12',
    glint='ffffff',lash='2b171b',brow='492a25',lip='e08985',rose='c65b62',
    fold='bc7464',mouth='631f2a',warm='9a534e',waterline='ebaaa0',bronze='67402b',lids='edb8a0',umber='905337')
profile=[(-2,2,63,55),(0,11,68,43),(5,23,72,24),(13,34,75,0),
    (23,45,76,-22),(34,54,78,-43),(47,60.5,78,-60),(61,64,77,-72),
    (78,68,77,-82),(94,69,76,-89),(107,69,77,-93),(121,70,80,-94),
    (139,72,81,-91),(156,73,77,-86),(174,71,68,-81),(193,62,49,-63),
    (209,43,31,-45),(217,16,10,-23),(218,2,-3,-6)]
def headSection(y):
    j=max(1,min(len(profile)-1,bisect([s[0] for s in profile],y)))
    a,b,c,d=[profile[min(len(profile)-1,max(0,i))] for i in (j-2,j-1,j,j+1)]
    span=c[0]-b[0]
    t=max(0,min(1,(y-b[0])/span))
    return [b[k]+(c[k]-b[k])*t*t*(3-2*t)+span*t*(1-t)*(
          (1-t)*(c[k]-a[k])/(c[0]-a[0])-t*(d[k]-b[k])/(d[0]-b[0])) for k in (1,2,3)]
def bell(x,y,a,b,w,h):
    return exp(-((x-a)/w)**2-((y-b)/h)**2)
def features(x,y):
    x=abs(x)
    def g(a,b,w,h):return bell(x,y,a,b,w,h)
    # Brow ridge, zygoma, orbital cavity, cheeks, temples.
    f=3.6*g(31,124,24,10)-4.5*g(31,104,22,13)+3.1*g(37,84,21,13)
    f+=2.8*g(31,69,23,25)-2.1*g(57,109,12,21)
    # Bridge, tip, alar lobule, soft triangle and columella.
    f+=7.2*g(0,91,10,27)+6.2*g(0,77,10.5,20)+10.4*g(0,66,8.5,7.7)
    f+=7.7*g(10,62,5.5,5.7)+5.2*g(0,58,4,4.5)-1.8*g(6.4,59,3.6,2.3)
    f-=1.3*g(15.8,61,1.9,4)
    f+=1.5*g(3.5,50,2.2,6)-.8*g(0,50,2.3,6)
    f+=2.8*g(0,37,22,10)-1.4*g(21,40,3.5,3.4)-1.54*g(0,25,15,4.5)+1.04*g(0,13,14,8)
    return f
def depth(x,y):
    w,front,back=headSection(y)
    t=min(1,abs(x)/w)
    c=sqrt(max(0,1-t*t))
    return (front+back)*.5+(front-back)*.5*c**.71+features(x,y)*c**2
def pt(x,y,z=None):
    return (x*.001,1.422+y*.001,(depth(x,y) if z is None else z)*.001)
rows=[];colors=[]
for j in range(197):
    y=-2+220*j/196
    w,front,back=headSection(y)
    row=[]
    for k in range(224):
        a=(k/224-.5)*tau
        x=w*sin(a)
        z=depth(x,y) if cos(a)>0 else (front+back)*.5+(front-back)*.5*cos(a)
        row.append(pt(x,y,z))
        f=max(0,cos(a))
        blush=f*(bell(abs(x),y,39,82,22,14)*.81+bell(x,y,0,66,12,7)*.36)
        shade=f*(bell(abs(x),y,31,112,23,7)*.28+bell(abs(x),y,6,58,10,3)*.29)
        colors.append((.883+.078*blush-shade,.564-.198*blush-shade,.439-.094*blush-shade*.85,1))
    rows.append(row)
strip('face',rows,colors=colors)
def patch(m,rows):
    n=len(rows[0]);faces=[]
    for j in range(len(rows)-1):
        for i in range(n-1):
            a=j*n+i
            faces.append((a,a+1,a+1+n,a+n))
    add(m,[v for row in rows for v in row],faces)
def stroke(m,pts,r):
    cord(m,pts,[.001*r*(.12+.88*sin(pi*i/(len(pts)-1))**.6) for i in range(len(pts))],6)
for s in (-1,1):
    # Corneal section enclosed by two curved eyelid rims.
    def eye(t,u,delta=0):
        x=s*(15.1+32*t)
        aperture=max(.001,sin(pi*t))**.77
        mid=101+3*t
        y=mid+aperture*(u*10.7-4.32)
        z=depth(x,y)+.53+aperture*(1.33+2.49*4*u*(1-u))+delta
        return pt(x,y,z)
    patch('sclera',[[eye(i/48,j/14) for i in range(49)]for j in range(15)])
    def iris(x,y,delta=0):
        t=(x-15.1)/32
        a=sin(t*pi)**.77
        u=max(.015,min(.985,((y-101-3*t)/a+4.32)/10.7))
        return eye(t,u,delta)
    for m,r,z in [('limbus',6.6,.18),('bronze',5.91,.29),('pupil',4.22,.46)]:
        patch(m,[[iris(30.4+r*cos(i*tau/48)*j/6,103.88+r*sin(i*tau/48)*j/6,z)for i in range(49)] for j in range(1,7)])
    oval('pupil',iris(30.4,104.14,.52),(.0012,.0012,.00032),12,7)
    for side in [0,1]:
        rows=[]
        for j in range(7):
            row=[]
            for i in range(49):
                t=i/48
                x,y,z=eye(t,side,.22)
                u=j/6
                v=(y-1.422)*1000+(1 if side else -1)*u*3.64*sin(t*pi)
                row.append(pt(x*1000,v,z*1000*(1-u)+depth(x*1000,v)*u+.81*sin(u*pi)))
            rows.append(row)
        patch('lids',rows)
        stroke('lash' if side else 'waterline',[eye(i/50,side,.4) for i in range(51)],.93 if side else .47)
    stroke('lash',[eye(.57+.42*i/19,0,.47)for i in range(20)],.32)
    for i in range(21):
        t=.21+.765*i/20
        x,y,z=eye(t,1,.4)
        h=.0016+.0023*t
        cord('lash',[(x,y,z),(x+s*.001*t,y+.00082,z+h*.91),(x+s*.0025*t,y+h*.87,z+h)],[.00026,.00014,.00003],5)
    stroke('lash',[eye(.87,1,.4),eye(.95,1,.53),pt(47.5*s,104.6),pt(50*s,106)],.85)
    for dx,dy,r in [(-1.92*s,1.36,.00128),(1.54*s,-1.36,.00053)]:
        oval('glint',iris(30.4+dx,104.14+dy,.84),(r,r,r*.45),12,6)
    stroke('fold',[pt(s*(16+30*t),105.7+8.2*sin(t*pi)**.79+3.7*t,depth(s*(16+30*t),105.7+8.2*sin(t*pi)**.79+3.7*t)+.28)for t in [j/32 for j in range(33)]],.29)
    # Arched brow with directional hair strokes and a tapered tail.
    def brow(t,d=0):
        x=s*(12+39*t)
        y=121.5+3.56*sin(pi*t)-2.35*t+.69*sin(t*6-3)+d
        return pt(x,y,depth(x,y)+.43)
    stroke('brow',[brow(i/40) for i in range(41)],1.66)
    for j in range(44):
        t=j/50
        h=random.uniform(.71,2.52)*(1-t*.64)
        stroke('brow',[brow(t,-h),brow(t+.038,h*.24),brow(t+.096,h)],.203)
    stroke('warm',[pt(s*(4+7*t),58.54+1.34*sin(pi*t),depth(4+7*t,58.54+1.34*sin(pi*t))+.44)for t in [j/24 for j in range(25)]],.76)
for upper in [0,1]:
    rows=[]
    for j in range(11):
        t=j/10
        row=[]
        for i in range(57):
            u=i/28-1
            x=21.2*u
            mid=37.1+2.05*u*u
            a=(1-u*u)**.88
            y=mid+a*t*((4.88+1.68*exp(-((abs(x)-5)/3.3)**2)) if upper else -6.32)
            z=depth(x,y)+.12+a*(2.36*(1-t)+sin(t*pi)*(2.24 if upper else 2.48))
            row.append(pt(x,y,z))
        rows.append(row)
    patch('rose' if upper else 'lip',rows)
stroke('mouth',[pt(21*u,37.1+2.05*u*u,depth(21*u,37.1+2.05*u*u)+.54+2.46*(1-u*u)**.88)for u in [i/22-1 for i in range(45)]],.58)
# Fine vermilion forehead motif, earrings, hairpin and swept fringe.
for x in [-.003,0,.003]:
    oval('rust',(x,1.56+x*x*381,.0826),(.00125,.003,.00076),8,5)
for s in [-1,1]:
    oval('skin',(.068*s,1.497,0),(.013,.024,.012))
    cord('gold',[(s*.075,1.486,.008),(s*.081,1.453,.014)],.0014)
    oval('jade',(s*.081,1.45,.014),(.0055,.009,.0055))
# Independently unwrapped, fluted sections. Sample the costume atlas at garment seams.
def interp(keys,t):
    j=max(1,min(len(keys)-1,bisect([r[0] for r in keys],t)))
    a,b=keys[j-1:j+1]
    f=max(0,min(1,(t-a[0])/(b[0]-a[0])))
    return [u+f*(v-u) for u,v in zip(a[1:],b[1:])]
def panel(m,rows,uvs):
    n=len(rows[0])
    start=len(data[group,m][0])
    fs=[]
    for j in range(len(rows)-1):
        for i in range(n-1):
            k=j*n+i
            fs.append((k,k+1,k+n+1,k+n))
    add(m,[p for row in rows for p in row],fs)
    for k,(x,y) in enumerate(uvs):uvdata[group,m][start+k]=(x/1024,1-y/1536)
def garment(m,profile,pattern,fold=0,steps=25,n=36,offset=0):
    for side in [1,-1]:
        rows=[];uvs=[]
        for i in range(steps+1):
            u=i/steps
            y=profile[0][0]*(1-u)+profile[-1][0]*u
            x,z,w,d=interp(profile,y)
            px,left,right,back,width=interp(pattern,y)
            row=[]
            for j in range(n+1):
                a=(j/n-.5)*pi
                t=sin(a)
                r=1+fold*(.43*sin(a*14+y*5)+.26*sin(a*31-y*8)+.23*sin(a*8-y*4))
                if m=='Skirt':r=1+(r-1)*(1.12-u)
                if m=='Crown':
                    drop=.056*t*t*(1-u)**2
                    row.append((x+t*w*r,y-drop+.0025*sin(13*a)*(1-u),z+side*cos(a)*d*r+.004*(1-u)))
                else:row.append((x+t*w*r,y+offset*(1-u)*(.49*sin(12*a)+.33*sin(21*a)),z+side*cos(a)*d*r))
                col=left+(right-left)*(.5+t*.5) if side==1 or back==0 else back+width*t
                if m=='Blouse' and side==1 and col<233:col=466-col
                if m=='Blouse' and side==-1:col=242+abs(t)*81;px=759+u*173
                if m=='Skirt' and side<0 and px<740 and abs(t)<.62:col=764+t*31;px=842+px*.25
                uvs.append((col,px))
            rows.append(row)
        panel(m,rows,uvs)
uvdata=defaultdict(dict)
# Swept hairline and layered front locks.
garment('Crown',[(1.585,0,-.016,.081,.098),(1.607,0,-.014,.081,.096),(1.637,0,-.009,.069,.077),(1.652,0,-.01,.05,.057),(1.662,0,-.01,.001,.002)],[(1.585,113,214,334,766,59),(1.637,79,237,305,766,36),(1.662,66,250,289,766,28)])
garment('Bun',[(1.598,0,-.095,.023,.019),(1.633,0,-.083,.059,.053),(1.665,0,-.079,.049,.045),(1.682,0,-.073,.023,.023),(1.684,0,-.073,.002,.002)],[(1.598,109,240,302,766,49),(1.684,54,258,293,766,21)])
for s in [-1,1]:
    for i in range(31):
        f=i/30
        rows=[];uvs=[]
        for j in range(24):
            t=j/23
            row=[]
            for k in range(5):
                w=k/4-.5
                angle=t*1.64+.13*f+.08*w
                x=s*(.002+.08*sin(angle)+.0012*sin(i*7)+.008*w)
                y=1.594+.041*f+.018*sin(pi*t)-t*t*(.12+.09*f)+w*.008
                z=.082-.028*f-.086*t**1.42+.011*sin(t*5)+.003*cos(2.7*w)
                row.append((x,y,z))
                uvs.append((273+s*(6+51*sin(angle))+w*8,105-f*27+t*18+t**3*54))
            rows.append(row)
        panel('Fringe',rows,uvs)
    # Fine flyaway strands anchored behind the parting. Layered locks cover the occiput.
    for i in range(43):
        f=i/42
        pts=[]
        length=.184+.084*sin(f*9)**2+.061*f
        wave=.008*cos(i*1.561)
        for j in range(34):
            t=j/33
            x=.023+.046*sin(min(1,t*3.65)*pi*.5)+.013*f+.008*sin(t*8.6+.35*i)*t
            z=.069-.035*f-.026*t+.009*sin(t*8+i*.18)
            pts.append((s*(x-.009*sin(t*pi)+wave*t),1.61-t*length,z))
        cord('chestnut' if i%6 else 'light',pts,[(.00078+.0014*sin(i*4.8)**2)*(.06+sin(pi*(j+2)/36)**.9) for j in range(34)],5)
    for j in range(8):
        t=j/7
        x=s*.091*t
        y=1.595+.035*t*t
        z=-.139+.017*t
        cord('gold',[(x,y,z),(x+s*.013,y+.008*t,z+.003)],.0016,7)
        for sign in [-1,1]:
            cord('pale',[(x,y,z),(x+s*.007,y+.007*sign,z-.006),(x+s*.018,y+.012*sign,z-.004)],[.0008,.0033,.00035],7,.49)
    for i in range(3):
        x=s*(.098+i*.005)
        for j in range(10-i*2):
            oval('pale',(x,1.631-j*.008,-.115),(.00175,.0039,.00175),6,4)
        oval('red',(x,1.559+.016*i,-.115),(.0029,.006,.003))
    bloom(s*.085,1.625,-.123,.0056)
    for j in range(8):
        a=tau*j/8
        cord('pale',[(0,1.592,-.149),(.013*sin(a),1.592+.013*cos(a),-.153),(.022*sin(a),1.592+.022*cos(a),-.146)],[.0008,.004,.0006],7,.42)
oval('red',(0,1.592,-.155),(.006,.006,.004))
loft('chestnut',[(0,1.382,-.081,.046,.024),(0,1.466,-.055,.082,.061),(0,1.519,-.04,.077,.072),(0,1.565,-.025,.074,.087),(0,1.608,-.016,.067,.079)],52,.016)
for sign in (-1,1):
    for j in range(4):
        x=.095+.007*j
        y=1.626-.0056*j
        z=-.118+.0016*j
        cord('gold',[(sign*x,y,z),(sign*x,y-.035-j*.007,z)],.00056,5)
        oval('red',(sign*x,y-.035-j*.007,z),(.00172,.0031,.00172),8,7)
    cord('gold',[(0,1.596,-.141),(.042*sign,1.601,-.143),(.095*sign,1.626,-.118),(.125*sign,1.603,-.111)],.0014,7)
group='hair'
# Wavy overlapping locks. Every strip has a curved cross section and individual tip.
for i in range(53):
    f=i/52
    rows=[];uvs=[]
    amp=random.uniform(.006,.019)
    length=random.uniform(.59,.772)-abs(f-.5)*.15
    for j in range(37):
        t=j/36
        row=[]
        for k in range(6):
            w=k/5-.5
            q=(2*f-1)*(.079+.043*sin(t*pi))
            x=q+.014*sin(t*9+i*.39)*t+w*.022*(1-t**4)
            y=1.637-.032*abs(f-.5)-length*t+w*.006*t
            z=-.089-.049*sin(t*2.25)-.014*cos(t*12+i*.51)-amp-.009*cos(w*3.1)+q*q*2.23
            row.append((x,y,z))
            uvs.append((766+(f-.5)*104*(1-t**2.6)+w*10,153+442*t))
        rows.append(row)
    panel('Locks',rows,uvs)
for s in [-1,1]:
    for i in range(11):
        x=.014*s
        cord('pale',[(x,1.59,-.149),(x,1.577-i*.009,-.149-i*.002)],.00072,5)
        oval('gold',(x,1.577-i*.009,-.149-i*.002),(.0018,.002,.002),6,5)
    oval('red',(.014*s,1.476,-.173),(.004,.009,.005))
group='body'
loft('skin',[(0,1.303,0,.071,.054),(0,1.384,0,.043,.043),(0,1.468,-.008,.039,.041)])
garment('Blouse',[(1.017,0,0,.121,.086),(1.097,0,.002,.13,.091),(1.179,0,.011,.15,.109),(1.226,0,.012,.154,.111),(1.27,0,0,.164,.091),(1.312,0,0,.171,.068),(1.337,0,0,.123,.06),(1.354,0,0,.048,.048)],
        [(1.017,469,202,344,763,60),(1.179,384,184,351,763,86),(1.312,295,153,387,763,98),(1.354,278,244,314,763,39)],.032,42)
garment('Sash',[(.93,0,0,.179,.134),(1.019,0,0,.132,.1),(1.091,0,0,.14,.104)],[(.948,542,193,348,0,0),(1.02,502,205,340,0,0),(1.091,446,208,339,0,0)],.01)
oval('gold',(0,1.007,.106),(.03,.019,.008))
oval('red',(0,1.006,.115),(.012,.012,.006))
group='tails'
garment('Skirt',[(.156,0,-.043,.338,.267),(.276,0,-.032,.325,.259),(.54,0,-.016,.267,.216),(.71,0,-.014,.235,.18),(.861,0,-.009,.196,.149),(.95,0,0,.172,.122),(.976,0,0,.144,.105)],
        [(.156,1376,95,422,764,178),(.294,1245,70,449,763,187),(.505,1018,103,426,762,158),(.72,848,132,405,763,131),(.842,661,160,370,765,106),(.976,519,209,339,762,70)],.129,52,96,.043)
for s in (-1,1):
    for side in [1,-1]:
        rows=[];uvs=[]
        for j in range(39):
            t=j/38
            row=[]
            for i in range(21):
                f=i/20
                a=.43+f*1.4+.31*t+.067*sin(t*11)
                y=.968-.691*t+.073*t*cos(f*3.46)+.031*t*sin(f*12)
                x=s*sin(a)*(.169+.186*t+.019*sin(f*14+t*11))
                z=side*cos(a)*(.144+.138*t+.023*sin(f*19+t*6))-.031*t
                row.append((x,y,z))
                uvs.append((764+s*(.36+f*.52)*(85+126*t),536+t*697))
            rows.append(row)
        panel('Veil',rows,uvs)
    for i in range(2):
        rows=[];uvs=[]
        for j in range(25):
            t=j/24
            row=[]
            for k in range(6):
                u=k/5-.5
                row.append((s*(.092+.057*t+.037*sin(t*6+i*.5)+.025*u),1.008-(.72-.135*i)*t,
                            -.127-.258*t-.018*sin(5*t+i)+u*.008))
                uvs.append((817+6*u,662+231*t))
            rows.append(row)
        panel('Ribbon',rows,uvs)
    x=s*.074
    group='thigh'+str(s)
    groups[group]=(x,.909,0)
    loft('ivory',[(x,.466,.014,.064,.067),(x,.524,.016,.076,.084),(x,.671,.01,.087,.101),(x,.85,0,.097,.107),(x,.918,0,.081,.087)],36,.069)
    group='calf'+str(s)
    groups[group]=(x,.508,.012)
    loft('ivory',[(x,.266,-.01,.048,.058),(x,.341,-.012,.072,.082),(x,.416,-.013,.077,.087),(x,.51,.013,.066,.069),(x,.54,.014,.058,.054)],36,.075)
    loft('boot',[(x,.062,0,.04,.057),(x,.14,0,.043,.048),(x,.238,-.008,.055,.068),(x,.324,-.01,.068,.077)])
    for y,r in [(.141,.045),(.29,.066),(.311,.069)]:
        loft('gold',[(x,y,-.01,r,r+.014),(x,y+.009,-.01,r+.001,r+.015)])
    oval('boot',(x,.061,.052),(.052,.056,.123),22,11)
    oval('gold',(x,.022,.055),(.051,.014,.121))
    group='arm'+str(s)
    groups[group]=(s*.173,1.296,0)
    def arm(y):return s*(.17+(1.34-y)*.166)
    garment('Shoulder',[(1.006,arm(1.006),-.024,.058,.072),(1.18,arm(1.18),-.007,.065,.08),(1.271,arm(1.271),0,.073,.086),(1.311,s*.152,0,.063,.079),(1.34,s*.112,0,.042,.068),(1.347,s*.098,0,.02,.038)],
          [(1.006,527,379,412,0,0),(1.175,429,379,397,0,0),(1.244,378,364,402,0,0),(1.311,319,345,391,0,0),(1.347,297,343,368,0,0)],.045)
    garment('Mantle',[(1.154,s*.212,-.002,.085,.108),(1.283,s*.181,0,.077,.096),(1.318,s*.145,0,.06,.08),(1.346,s*.104,0,.037,.065)],
        [(1.154,416,359,397,0,0),(1.235,368,361,398,0,0),(1.314,307,354,384,0,0),(1.346,294,353,371,0,0)],.031,27,48,.012)
    group='sleeve'+str(s)
    groups[group]=(arm(1.037),1.037,-.024)
    garment('Sleeve',[(.774,arm(.774),.059,.029,.039),(.831,arm(.831),.047,.041,.052),(.85,arm(.85),.043,.068,.071),(.897,arm(.897),.03,.085,.106),(.973,arm(.973),-.002,.076,.092),(1.056,arm(1.056),-.024,.063,.078),(1.093,arm(1.093),-.027,.057,.064)],
        [(.774,714,434,457,0,0),(.831,681,433,451,0,0),(.858,665,398,451,0,0),(.919,617,377,441,0,0),(1.093,481,381,405,0,0)],.092,26)
    x=arm(.784)
    oval('skin',(x,.748,.058),(.026,.063,.037))
    for k in range(4):
        z=.033+k*.017
        cord('skin',[(x,.729,z),(x-s*.005,.69,z+.003),(x-s*.016,.667+.005*abs(k-2),z+.008)],[.0095,.008,.006])
    cord('skin',[(x,.758,.077),(x-s*.019,.728,.102),(x-s*.026,.712,.106)],[.013,.011,.008])

# Longquan-inspired double fuller, swept guard, inlaid clouds, wrapped grip, pommel and streamers.
group='sword'
for s in (-1,1):
    for m,lo,hi,u,v in [('edge',.76,1,.017,.0015),('alloy',.23,.76,.039,.017),('blue',0,.23,.043,.039)]:
        ring=[]
        for z,w in [(-.764,.131),(-.64,.154),(-.41,.135),(.64,.115),(1.17,.084),(1.58,.002)]:
            ring.append([(s*w*r,h*w/.15-.046,z) for r,h in [(lo,u),(hi,v),(hi,-v),(lo,-u)]])
        strip(m,ring)
    for y in [-.003,-.09]:
        cord('rune',[(s*.024,y,-.59),(s*.016,y,.75),(s*.002,y,1.36)],[.006,.004,.0007])
    for i in range(5):
        a=.48+i*.13
        cord('gold',[(0,-.003,a-.08),(s*.045,-.009,a),(s*.016,-.004,a+.16)],[.002,.006,.001])
    for j in range(3):
        cord(['gold','blue','pale'][j],[(s*.056,-.045,-.742),(s*.196,-.049,-.699-j*.033),(s*.283,-.047,-.612-j*.072),(s*(.372-j*.029),-.046,-.486-j*.13)],[.05,.049-j*.006,.031,.002],12,.74)
    cord('gold',[(s*.08,-.022,-.69),(s*.12,-.018,-.54),(s*.028,0,-.33)],[.044,.021,.001])
cord('boot',[(0,-.052,-.757),(0,-.052,-1.198)],.053,24)
for i in range(16):
    z=-.777-i*.026
    cord('gold' if i%4==0 else 'teal',[(0,-.052,z),(0,-.052,z-.012)],.056,20)
for z,r in [(-.74,.121),(-1.208,.084)]:
    oval('gold',(0,-.048,z),(r,.078,r),24,10)
    oval('jade',(0,.005,z),(r*.66,.047,r*.66),20,10)
    oval('rune',(0,.047,z),(r*.23,.009,r*.24))
group='tassel'
for i in range(9):
    cord('red' if i%3 else 'thread',[(.021*sin(t*8+i)+.07*t*sin(i),-.052-.161*t+.024*cos(i+6*t),-1.22-t*(.56+.02*i)) for t in [j/14 for j in range(15)]],.006,6)
oval('gold',(0,-.072,-1.317),(.041,.037,.05))

materials={}
atlas=bpy.data.images.load(str(root/'src/assets/garden/silk.png'))
atlas.pack()
for _,m in uvdata:palette[m]='ffffff'
for name,hue in palette.items():
    mat=bpy.data.materials.new(name)
    p=mat.node_tree.nodes.get('Principled BSDF')
    rgba=[(v/255)**2.2 for v in bytes.fromhex(hue)]+[1]
    mat.diffuse_color=rgba
    p.inputs['Base Color'].default_value=rgba
    p.inputs['Roughness'].default_value=.5
    if name in ('gold','pale','alloy','edge','rune','blue','jade'):
        p.inputs['Metallic'].default_value=.46
        p.inputs['Roughness'].default_value=.24
        p.inputs['Emission Color'].default_value=rgba
        p.inputs['Emission Strength'].default_value=1.66 if name=='rune' else .18
    if name=='glint':
        p.inputs['Emission Color'].default_value=rgba
        p.inputs['Emission Strength'].default_value=.91
    if name=='face':
        node=mat.node_tree.nodes.new('ShaderNodeVertexColor')
        node.layer_name='Color'
        mat.node_tree.links.new(node.outputs['Color'],p.inputs['Base Color'])
    if name in {m for _,m in uvdata}:
        texture=mat.node_tree.nodes.new('ShaderNodeTexImage')
        texture.image=atlas
        mat.node_tree.links.new(texture.outputs['Color'],p.inputs['Base Color'])
        p.inputs['Roughness'].default_value=.54
    materials[name]=mat
parents={}
for group,p in groups.items():
    obj=bpy.data.objects.new(group,None)
    obj.location=(p[0],-p[2],p[1])
    bpy.context.collection.objects.link(obj)
    parents[group]=obj
for (group,m),(points,faces,colors) in data.items():
    geo=bpy.data.meshes.new(group+'_'+m)
    geo.from_pydata([(x,-z,y) for x,y,z in points],[],faces)
    if colors:
        attr=geo.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
        for i,c in enumerate(colors):attr.data[i].color=c
        geo.color_attributes.active_color=attr
    bm=bmesh.new();bm.from_mesh(geo)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(geo);bm.free()
    if (group,m) in uvdata:
        uv=geo.uv_layers.new()
        for loop in geo.loops:uv.data[loop.index].uv=uvdata[group,m][loop.vertex_index]
    geo.materials.append(materials[m])
    for poly in geo.polygons:poly.use_smooth=True
    obj=bpy.data.objects.new(group+'_'+m,geo)
    bpy.context.collection.objects.link(obj)
    obj.parent=parents[group]
    obj.location=-parents[group].location
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Tingwan.blend'),compress=True)
target=root/'src/assets/garden/tingwan.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',export_image_format='JPEG',export_jpeg_quality=96)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(target))
assert bpy.data.objects['head_face'].data.color_attributes and not bpy.data.objects['head_face'].data.uv_layers
assert all(name in bpy.data.objects for name in groups)
print('GLB validated:',target.stat().st_size,len(groups),'pivots')
