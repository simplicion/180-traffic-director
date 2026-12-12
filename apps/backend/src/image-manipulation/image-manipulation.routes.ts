import { Router } from 'express';
import multer from 'multer';
import { ImageManipulationController } from './image-manipulation.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
});

export const imageProtectedRoutes = Router();
export const imagePublicRoutes = Router();

// Protected Management API (/api/v1/image-manipulation/*)
imageProtectedRoutes.get('/frames', ImageManipulationController.listFrames);
imageProtectedRoutes.post('/frames', upload.single('file'), ImageManipulationController.createFrame);
imageProtectedRoutes.get('/frames/:frameId', ImageManipulationController.getFrameDetail);
imageProtectedRoutes.patch('/frames/:frameId', ImageManipulationController.updateSettings);
imageProtectedRoutes.delete('/frames/:frameId', ImageManipulationController.deleteFrame);
imageProtectedRoutes.get('/frames/:frameId/svg', ImageManipulationController.getFrameSvg);
imageProtectedRoutes.post('/frames/:frameId/viewer-session', ImageManipulationController.getViewerSession);

// Staged Upload, Non-Destructive Recipe & Approval Workflow
imageProtectedRoutes.post('/frames/:frameId/stage-upload', upload.single('file'), ImageManipulationController.stageUpload);
imageProtectedRoutes.post(
  '/frames/:frameId/stage-recipe',
  upload.fields([{ name: 'reference', maxCount: 1 }]),
  ImageManipulationController.stageRecipe
);
imageProtectedRoutes.get('/frames/:frameId/pending', ImageManipulationController.getPending);
imageProtectedRoutes.delete('/frames/:frameId/pending', ImageManipulationController.discardPending);
imageProtectedRoutes.post('/frames/:frameId/approve', ImageManipulationController.approvePending);
imageProtectedRoutes.post('/frames/:frameId/rollback/:version', ImageManipulationController.rollbackVersion);
imageProtectedRoutes.post('/frames/:frameId/revoke', ImageManipulationController.revokeFrame);
imageProtectedRoutes.post('/frames/:frameId/restore', ImageManipulationController.restoreFrame);

// Scoped Recipient Tokens & Forensic LSB Watermark Decoder
imageProtectedRoutes.post('/frames/:frameId/tokens', ImageManipulationController.createToken);
imageProtectedRoutes.post('/frames/:frameId/tokens/:tokenId/revoke', ImageManipulationController.revokeToken);
imageProtectedRoutes.post('/frames/:frameId/decode-watermark', upload.single('file'), ImageManipulationController.decodeWatermark);

// BitMorph Real-Time Simulation Lab
imageProtectedRoutes.post(
  '/bitmorph/simulate',
  upload.fields([
    { name: 'reference', maxCount: 1 },
    { name: 'target', maxCount: 1 },
  ]),
  ImageManipulationController.simulateBitMorph
);

// Public Viewer, Manifest, Content & SSE Stream (/api/public/frames/*)
imagePublicRoutes.get('/:frameCode/manifest', ImageManipulationController.publicManifest);
imagePublicRoutes.get('/:frameCode/content/:version', ImageManipulationController.publicContent);
imagePublicRoutes.get('/:frameCode/stream', ImageManipulationController.publicStreamSse);
imagePublicRoutes.get('/:frameCode/live.png', ImageManipulationController.edgeServeImage);
imagePublicRoutes.get('/:frameCode/share', ImageManipulationController.publicSharePage);
imagePublicRoutes.post('/validate-svg', ImageManipulationController.publicValidateSvg);
