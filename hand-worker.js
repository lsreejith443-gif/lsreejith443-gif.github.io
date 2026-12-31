// Run inference off the UI thread. Only landmarks leave the worker.
let detector;
async function setup() {
  importScripts('./assets/hand/vision_bundle.js');
  const files = await Vision.FilesetResolver.forVisionTasks(new URL('./assets/hand', self.location).href);
  detector = await Vision.HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL('./assets/hand/hand_landmarker.task', self.location).href },
    runningMode: 'VIDEO', numHands: 1,
    minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.55, minTrackingConfidence: 0.5
  });
  postMessage({ready:true});
}
self.onmessage = ({data}) => {
  try {
    const points = detector.detectForVideo(data.frame, data.time).landmarks[0];
    postMessage({points});
  } catch {
    postMessage({error:true});
  } finally {
    data.frame.close();
  }
};
setup().catch(error => { console.error(error); postMessage({error:true}); });
