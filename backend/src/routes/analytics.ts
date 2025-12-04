import express from 'express';
import {
  detectPatterns,
  generatePredictions,
  getRecommendations,
  detectAnomalies,
  analyzeBookingBehavior,
  getAIInsights,
  reviewRecommendation,
  resolveAnomaly,
} from '../controllers/analyticsController';
import { authenticate, authorize } from '../middleware/auth';

const router = express.Router();

// All analytics routes require authentication
router.use(authenticate);

// Get AI insights summary
router.get('/insights', getAIInsights);

// Pattern detection
router.get('/patterns', authorize('ai.patterns'), detectPatterns);

// Predictions
router.get('/predictions', authorize('ai.view'), generatePredictions);

// Recommendations
router.get('/recommendations', authorize('ai.recommendations'), getRecommendations);
router.patch('/recommendations/:id/review', authorize('ai.recommendations'), reviewRecommendation);

// Anomalies
router.get('/anomalies', authorize('ai.view'), detectAnomalies);
router.patch('/anomalies/:id/resolve', authorize('ai.view'), resolveAnomaly);

// Behavior analysis
router.get('/behavior', authorize('ai.view'), analyzeBookingBehavior);

export default router;
