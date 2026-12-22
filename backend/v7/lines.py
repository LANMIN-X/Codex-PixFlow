import numpy as np
import cv2 as _cv
_cv.setNumThreads(1)
def getlines(src,hi=78,minlen=26,gap=3,threshold=17):
 a=np.ascontiguousarray(np.clip(src,0,255),dtype=np.uint8)
 e=_cv.Canny(a,hi*.38,hi,apertureSize=3)
 L=_cv.HoughLinesP(e,1,np.pi/360.,threshold,minLineLength=minlen,maxLineGap=gap)
 return np.empty((0,4),dtype=float) if L is None else np.asarray(L[:,0,:],dtype=float)
