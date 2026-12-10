import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d
im=np.asarray(Image.open(__import__('sys').argv[1]).convert('RGB'),dtype=float)
H,W,_=im.shape
# Hintergrundfarbe je Zeile direkt links neben dem Porträt abnehmen
bg=np.median(im[:,1046:1062],axis=1); bg[500:]=bg[470:500].mean(axis=0); bg=gaussian_filter1d(bg,14,axis=0)
hole=np.zeros((H,W)); hole[:517,:1044]=1; hole[:665,:772]=1
soft=np.clip(gaussian_filter(hole,5)*1.6,0,1)[...,None]
im=im*(1-soft)+bg[:,None,:]*soft
# Grundhelligkeit auf das Schwarz der Seite absenken, sonst sieht man das Rechteck
im=np.clip((im-13)*255/242,0,255)+np.array([4,4,6])*(1-np.clip(im/255,0,1))
x0=730
im=im[:,x0:]; h,w,_=im.shape
yy,xx=np.mgrid[0:h,0:w].astype(float)
sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
# oben breit ausblenden (dort ist links nur Hintergrund), unten schmal (Hand)
mix=sm((yy-460)/90)
left=sm((xx-0)/360)*(1-mix)+sm(xx/70)*mix
a=left*sm((w-1-xx)/(95+120*(1-np.clip((yy-470)/60,0,1))*np.clip((570-yy)/60+1,0,1)))*sm(yy/230)*sm((h-1-yy)/200)
out=np.dstack([im,a*255]).round().astype(np.uint8)
Image.fromarray(out,'RGBA').save('ai/willi.webp','WEBP',quality=86,method=6)
# Aufruf aus dem Repo-Stamm: python tools/intelligenzverleih/portraet-freistellen.py banner.png
