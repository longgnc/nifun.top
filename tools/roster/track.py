"""Track the supplied clip locally. Use the wide, full-body take, not the repeated copy."""
from pathlib import Path
import os,sys
tmp=Path('../tmp/courtyard').resolve()
sys.path.insert(0,str(tmp/'posekit'))
import cv2, mediapipe as mp,numpy as np
second='kua' in sys.argv
source=Path('C:/Users/longfh/Downloads/朝你大胯捏一把 (经典纯享)_爱给网_aigei_com.mp4') if second else next(Path('C:/Users/longfh/Downloads/角色和坐骑/坤哥').glob('*.mp4'))
cap=cv2.VideoCapture(str(source))
cap.set(cv2.CAP_PROP_POS_FRAMES,0 if second else 390)
poses=[]
prev=None
with mp.solutions.pose.Pose(model_complexity=1,smooth_landmarks=False,min_tracking_confidence=.45) as pose:
 for i in range(4149 if second else 990):
  ok,img=cap.read()
  if not ok:break
  img=cv2.resize(img,(960,540))
  small=cv2.resize(img,(32,18)).astype(float)
  delta=0 if prev is None else np.mean(abs(small-prev))
  prev=small
  res=pose.process(img[:,:,::-1].copy())
  def xyz(land):return [[p.x,p.y,p.z,p.visibility]for p in land.landmark] if land else np.full((33,4),np.nan)
  m=cv2.inRange(cv2.cvtColor(img,cv2.COLOR_BGR2HSV),(0,95,92),(18,255,255))
  candidates=cv2.findContours(cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((6,6),np.uint8)),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)[0]
  ball=max(candidates,key=cv2.contourArea,default=None)
  row=[*xyz(res.pose_world_landmarks),*xyz(res.pose_landmarks)]
  row.append([delta,0,0,0] if second else cv2.boundingRect(ball) if ball is not None else [0]*4)
  poses.append(row)
np.save(tmp/('kua.npy' if second else 'tracked.npy'),poses)
