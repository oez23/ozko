import json, sys
from pathlib import Path
root = Path(__file__).resolve().parent
sys.path.insert(0, str(root / 'tools/vision-deps'))
import cv2 as cv
import numpy as np
cv.setNumThreads(2)


def person(images):
    import mediapipe as mp
    vision = mp.tasks.vision
    options = vision.ImageSegmenterOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(root / 'tools/portrait-1214/selfie.tflite')),
        output_confidence_masks=True)
    keys, last = [], None
    with vision.ImageSegmenter.create_from_options(options) as model:
        for i, im in images:
            if i % 3 and i != job['frames'] - 1:
                continue
            result = model.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv.cvtColor(im, cv.COLOR_BGR2RGB)))
            mask = (result.confidence_masks[-1].numpy_view().squeeze() > .85).astype('uint8')
            contours = cv.findContours(mask, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)[0]
            c = max(contours, key=cv.contourArea, default=None)
            found = c is not None and .005 < cv.contourArea(c)/mask.size < .95
            if found:
                # Sample a closed silhouette at equal arc length and align cyclic phase.
                p = cv.approxPolyDP(c, 2, True).reshape(-1, 2)
                p = np.vstack([p, p[0]])
                d = np.r_[0, np.linalg.norm(np.diff(p, axis=0), axis=1).cumsum()]
                t = np.arange(32)*d[-1]/32
                q = np.stack([np.interp(t, d, axis) for axis in p.T], axis=1)/mask.shape[::-1]
                if last is not None:
                    q = min((np.roll(q, j, axis=0) for j in range(32)), key=lambda v: np.linalg.norm(v-last))
                last = q
            keys.append(dict(frame=i, found=found, points=[dict(x=round(x,6), y=round(y,6)) for x,y in last] if last is not None else []))
    # Reject transient false detections on fixtures and reflections.
    import itertools
    for found, group in itertools.groupby(keys, key=lambda k: k['found']):
        run = list(group)
        if found and len(run) < 5:
            for k in run:
                k['found'] = False
    if not any(k['found'] for k in keys):
        return dict(error='Keine ausreichend deutliche Person erkannt.')
    for k in keys:
        if not k['points']:
            k['points'] = next(v['points'] for v in keys if v['found'])
    return dict(keyframes=keys)


def remove(images):
    writer = None
    try:
        for i, im in images:
            h,w = im.shape[:2]
            if writer is None:
                writer = cv.VideoWriter('clean.avi', cv.VideoWriter_fourcc(*'FFV1'), 30, (w,h))
                if not writer.isOpened():
                    raise RuntimeError('FFV1')
            mask = np.zeros((h,w), np.uint8)
            cv.fillPoly(mask, [np.int32(job['polygons'][i]*np.array([w,h]))], 255)
            mask = cv.dilate(mask, np.ones((5,5), np.uint8))
            if not 0 < cv.countNonZero(mask) < mask.size*.25:
                return dict(error='Kleinere, vollständige Objektmaske wählen (unter 25 %).')
            writer.write(cv.inpaint(im, mask, 4, cv.INPAINT_TELEA))
    finally:
        if writer is not None:
            writer.release()
    return dict(ok=True)


def camera(images):
    # Keep a fixed set of landmarks, preserving a single arbitrary scale.
    views = []
    for i, im in images:
        if i % 5 == 0 or i == job['frames']-1:
            views.append((i, cv.cvtColor(im, cv.COLOR_BGR2GRAY)))
    h,w = views[0][1].shape
    f = 1.1*max(h,w)
    K = np.array([[f,0,w/2],[0,f,h/2],[0,0,1.]])
    p = cv.goodFeaturesToTrack(views[0][1], 1600, .005, 6)
    failure = dict(error='Zu wenig stabile Tiefenmerkmale. Längere seitliche Kamerafahrt wählen.')
    if p is None or len(p)<40:
        return failure
    tracks = [p.reshape(-1,2)]
    for (_,a),(_,b) in zip(views,views[1:]):
        q,ok,_ = cv.calcOpticalFlowPyrLK(a,b,tracks[-1],None)
        back,valid,_ = cv.calcOpticalFlowPyrLK(b,a,q,None)
        keep = (ok.ravel()*valid.ravel()>0)&(np.linalg.norm(back-tracks[-1],axis=1)<1)
        if keep.sum()<40:
            return failure
        tracks = [t[keep] for t in tracks]+[q[keep]]
    a,b = tracks[0], tracks[-1]
    _,plane = cv.findHomography(a,b,cv.RANSAC,2)
    if plane is None or plane.mean()>.9:
        return failure
    E,m = cv.findEssentialMat(a,b,K,cv.RANSAC,.999,1.)
    if E is None:
        return failure
    n,R,t,m = cv.recoverPose(E,a,b,K,mask=m)
    if n<35:
        return failure
    idx = m.ravel()>0
    X = cv.triangulatePoints(K@np.eye(3,4), K@np.c_[R,t], a[idx].T,b[idx].T)
    xyz = (X[:3]/X[3]).T.copy()
    poses = []
    for (frame,_),points in zip(views,tracks):
        ok,r,t,inliers = cv.solvePnPRansac(xyz, points[idx], K, None, reprojectionError=2.)
        if not ok or len(inliers)<max(25,.6*n):
            return failure
        R = cv.Rodrigues(r)[0]
        poses.append(dict(frame=frame, rotation=R.tolist(), center=(-R.T@t).ravel().tolist(), inliers=len(inliers)))
    return dict(poses=poses, landmarks=xyz.tolist(), K=K.tolist(), fps=30, width=w,height=h,
                convention='OpenCV world-to-camera rotation, world center, estimated focal length, relative scale')


job = json.loads(Path('job.json').read_text())
cap = cv.VideoCapture('input.avi')
def frames():
    for i in range(job['frames']):
        ok,im = cap.read()
        if not ok:
            raise ValueError('Incomplete input')
        yield i,im
print(json.dumps(dict(person=person, camera=camera, remove=remove)[job['kind']](frames()), allow_nan=False))
