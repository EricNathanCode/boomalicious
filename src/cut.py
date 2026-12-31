import aud,numpy as np,os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'snd'))
A=os.path.abspath; O=A('../../snd')+os.sep
def out(name,f,a=0,b=None,ch=1,br=96000,fi=.005,fo=.02,gain=None):
    s=aud.Sound(A(f)); r=int(s.specs[0]); x=s.data().astype(np.float32)[int(a*r):int(b*r) if b else None]
    if ch==1 and x.shape[1]>1:x=x.mean(axis=1,keepdims=True)
    x=x/np.abs(x).max()*(gain or .95); n=len(x)
    i=int(fi*r);o=int(fo*r); x[:i]*=np.linspace(0,1,i)[:,None]; x[-o:]*=np.linspace(1,0,o)[:,None]
    x=np.ascontiguousarray(x)
    aud.Sound.buffer(x,r).write(O+name+'.mp3',r,ch,aud.FORMAT_S16,aud.CONTAINER_MP3,aud.CODEC_MP3,br)
    print(name,n/r,os.path.getsize(O+name+'.mp3'))
out('alarm','3411.mp3',0,4.95)
out('rocket','rocket.mp3',1.95,5.9,fi=.1,fo=.15)
out('far','1023.mp3',0,2.5,fo=.8)
out('bang1','1137.mp3',0,.7,fo=.2)
out('bang2','1138.mp3',0,.5,fo=.2)
out('finale','2672.mp3',58,92,ch=2,br=112000,fi=.5,fo=3)
out('switch','3061.ogg',fo=.05)
out('click','0036.ogg',0,None)
