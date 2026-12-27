# Renders the soundtrack "Long Orbit": 5:00, stereo. Usage: python3 compose.py out.wav
import sys, numpy as np
from multiprocessing import Pool
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
SR=44100; LEN=300; N=SR*LEN; rng=np.random.default_rng(7)
dry=np.zeros((2,N),np.float32); wet=np.zeros((2,N),np.float32)
hz=lambda m:440*2**((m-69)/12)
def put(x,t,pan=0,g=1,send=.5):
    i=int(t*SR); 
    if i>=N: return
    x=x[:N-i]*g; a=(pan+1)*np.pi/4; L,R=np.cos(a),np.sin(a); j=i+len(x)
    for b,k in((dry,1-send),(wet,send)):
        b[0,i:j]+=x*L*k; b[1,i:j]+=x*R*k
def ramp(pts):  # piecewise linear level over the track
    x,y=zip(*pts); return lambda t: float(np.interp(t,x,y))
S=10.0 # seconds per chord
# root, chord notes (midi)
C=dict(Dm=(38,[50,57,60,64,65]),Bb=(34,[50,53,57,58,65]),F=(41,[48,53,57,60,67]),C=(36,[48,52,55,62,67]),
 Gm=(43,[50,55,58,62,69]),Am=(33,[52,55,57,60,67]),G=(43,[50,55,59,62,69]),Em=(40,[52,55,59,62,66]))
A=['Dm','Bb','F','C']; B=['Gm','Bb','Dm','Am']; L=['F','G','Em','Am']  # L lifts into F lydian
prog=['Dm','Dm','Bb','F','Dm','C']+A+['Gm','Bb','Am']+B+['F','C','Dm']+L+['F','G']+A+['Gm','Dm','Dm']
prog=prog[:30]; assert len(prog)==30,len(prog)
prog[29]='Dm'
padL=ramp([(0,.8),(60,.8),(130,.85),(200,1),(255,.95),(300,.8)])
# --- pads: detuned partials that open and close slowly
def pad(a):
    m,d,bright,seed=a; rng=np.random.default_rng(seed)
    n=int(d*SR); t=np.arange(n)/SR; out=[]
    for ch in(0,1):
        x=np.zeros(n)
        for det in(-.06,.05,.0 if ch else .11):
            f=hz(m+det); ph=rng.random()*6.28
            for h in range(1,7):
                if f*h>6000: break
                lfo=1+.5*np.sin(2*np.pi*(.05+.013*h)*t+rng.random()*6.28)
                x+=np.sin(2*np.pi*f*h*t+ph*h)*lfo*bright**(h-1)/h
        out.append(x)
    a=np.clip(t/3.6,0,1); r=np.clip((d-t)/4.6,0,1); env=(np.sin(a*np.pi/2)*np.sin(r*np.pi/2))**1.3
    return [o*env for o in out]
jobs=[(m,min(S+4.5,LEN-i*S),.62 if 200<=i*S<260 else .5,100+i*10+k) for i,c in enumerate(prog) for k,m in enumerate(C[c][1])]
with Pool() as pool: pads=pool.map(pad,jobs,chunksize=5)
for i,c in enumerate(prog):
    t0=i*S; r,ns=C[c]; d=min(S+4.5,LEN-t0); lv=padL(t0)
    for k,m in enumerate(ns):
        p=pads[i*5+k]; g=.017*lv*(.7,.9,1,1,1)[k]
        put(p[0],t0,-.8+.2*k,g,.55); put(p[1],t0,.8-.2*k,g,.55)
    n=int(d*SR); t=np.arange(n)/SR; f=hz(r)  # deep drone
    e=np.clip(t/3,0,1)*np.clip((d-t)/4,0,1); put((np.sin(2*np.pi*f*t)+.25*np.sin(4*np.pi*f*t+.4))*e*(1+.15*np.sin(.7*t)),t0,0,.060*lv,.2)
# --- FM bells
def bell(m,d=6):
    t=np.arange(int(d*SR))/SR; f=hz(m); return np.sin(2*np.pi*f*t+1.6*np.exp(-t*3)*np.sin(2*np.pi*f*3.5*t))*np.exp(-t*1.15)*np.clip(t/.004,0,1)
bl=ramp([(0,.6),(60,.45),(130,.35),(195,.5),(205,1),(255,1),(270,.6),(300,.4)])
t=5.0
while t<288:
    ns=C[prog[int(t//S)]][1]; m=ns[rng.integers(5)]+12*rng.integers(1,3); lv=bl(t); v=.085*lv*rng.uniform(.5,1)
    put(bell(m),t,rng.uniform(-.8,.8),v,.75)
    if rng.random()<.4: put(bell(ns[rng.integers(5)]+24),t+.5,rng.uniform(-.8,.8),v*.6,.8)
    t+=float(rng.choice([1,1.5,2,3,4] if 200<=t<258 else [2.5,3,4,5,6]))
# --- plucked pattern with echoes, eighth notes at 60 bpm
def pluck(m):
    t=np.arange(int(1.3*SR))/SR; f=hz(m); return sum(np.sin(2*np.pi*f*h*t)*np.exp(-t*(3+2.2*h))/h for h in(1,2,3,4))*np.clip(t/.006,0,1)
al=ramp([(58,0),(75,1),(195,1),(203,0),(254,0),(264,.9),(280,.7),(292,0)]); pat=[0,2,1,3,2,4,3,1,0,3,2,4,1,3,4,2]
for k in range(600):
    t=k*.5; lv=al(t)
    if lv<=0.01: continue
    ns=C[prog[int(t//S)]][1]; x=pluck(ns[pat[k%16]]+12*(1+(k%32>=24)))
    v=.075*lv*(1 if k%4==0 else .7)*rng.uniform(.85,1)
    for e in range(4): put(x,t+e*.75,(-.55 if (k+e)%2 else .55),v*.45**e,.4)
# --- bass pulse
def bass(m,d):
    t=np.arange(int(d*SR))/SR; f=hz(m); return np.tanh(1.5*(np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t)))*np.clip(t/.05,0,1)*np.exp(-t*.55)*np.clip((d-t)/.4,0,1)
sl=ramp([(68,0),(80,1),(196,1),(202,0),(258,0),(266,.9),(278,.6),(286,0)])
for i,c in enumerate(prog):
    r=C[c][0]; r=r if r<41 else r-12*(r>=43)
    for o,d in((0,4.2),(5,2.4),(7.5,2.4)):
        lv=sl(i*S+o); m=r+(12 if o==7.5 else 0)
        if lv>.01: put(bass(m,d),i*S+o,0,.062*lv,.12)
# --- lead: soft gliding voice with vibrato. (start beat within the melody, midi, length)
def lead(seq,t0,g):
    end=max(s+d for s,_,d in seq)+3; n=int(end*SR); t=np.arange(n)/SR; p=np.zeros(n); e=np.zeros(n)
    p[:]=seq[0][1]
    for s,m,d in seq:
        a,b=int(s*SR),int((s+d)*SR); p[a:]=m; u=np.arange(n-a)/SR
        e[a:]=np.maximum(e[a:]*np.exp(-u*3),np.clip(u/.35,0,1)*np.where(u<d,1,np.exp(-(u-d)*1.8)))
    k=int(.16*SR); p=np.convolve(np.pad(p,(k,k),'edge'),np.ones(k)/k,'same')[k:-k]; e=np.convolve(e,np.ones(1500)/1500,'same')
    vib=.13*np.sin(2*np.pi*4.6*t)*np.clip(e,0,1); ph=2*np.pi*np.cumsum(hz(p+vib))/SR
    x=(np.sin(ph)+.28*np.sin(2*ph)+.10*np.sin(3*ph)+.03*np.sin(5*ph))*e
    put(x,t0,-.12,g,.5); put(x,t0+.75,.5,g*.28,.7); put(x,t0+1.5,-.5,g*.13,.8)
def follow(t0,phr,g): lead(phr,t0,g)
# phrases of 40 s over B (Gm Bb Dm Am) and the F C Dm answer
follow(130,[(0,74,3),(3,77,2),(5,79,4.5),(10,77,3),(13,74,2),(15,70,4),(20,69,3),(23,74,3),(26,77,3.5),(30,76,3),(33,72,2),(35,69,4.5)],.066)
follow(170,[(0,72,3),(3,77,2),(5,81,4.5),(10,79,3),(13,76,2),(15,72,4.5),(20,74,3),(23,77,2),(25,74,4.8)],.070)
follow(260,[(0,69,3),(3,74,2),(5,77,4.5),(10,74,3),(13,70,2),(15,69,3)],.050)
# --- solar wind: slow filtered noise
nz=rng.standard_normal((2,N)); w=np.zeros((2,N))
tt=np.arange(N)/SR
for lo,hi,sp,ph in((180,420,.031,0),(500,1100,.047,2),(1500,3200,.023,4)):
    s=butter(2,[lo,hi],'band',fs=SR,output='sos')
    for ch in(0,1): w[ch]+=sosfilt(s,nz[ch])*np.clip(.35+.65*np.sin(2*np.pi*sp*tt+ph+ch*.7),0,1)
wet+=(w*.010).astype(np.float32)
# --- hall
n=int(5.5*SR); t=np.arange(n)/SR; out=dry.copy(); sos=butter(2,[220,7500],'band',fs=SR,output='sos')
for ch in(0,1):
    ir=sosfilt(sos,rng.standard_normal(n))*np.exp(-t*1.15)*np.clip(t/.03,0,1); ir/=np.sqrt((ir**2).sum())
    out[ch]+=fftconvolve(wet[ch],ir)[:N]*1.1
hp=butter(2,28,'high',fs=SR,output='sos'); out=np.stack([sosfilt(hp,o) for o in out])
g=np.clip(tt/3,0,1)*np.clip((LEN-tt)/7,0,1); g=np.sin(g*np.pi/2); out*=g
out=np.tanh(out/np.abs(out).max()*.8); out*=.84/np.abs(out).max()
wavfile.write(sys.argv[1],SR,(out.T*32767).astype(np.int16))
r=np.sqrt((out**2).mean(0)); print('peak',np.abs(out).max()); print('rms dB per 20s',[round(float(20*np.log10(np.sqrt((r[i*SR:(i+20)*SR]**2).mean())+1e-9)),1) for i in range(0,300,20)])
