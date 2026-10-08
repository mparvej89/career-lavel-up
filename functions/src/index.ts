import { onRequest } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { generateCardImage } from './generateCard';
import { handleLookupProfile, handleSaveProfile, handleResetProfile } from './profile';

admin.initializeApp({
  storageBucket: 'career-lavel-up.firebasestorage.app'
});

// Automatically ensure CORS is configured on the Storage bucket for all origins
(async () => {
  try {
    const bucket = admin.storage().bucket();
    await bucket.setCorsConfiguration([
      {
        origin: ['*'],
        method: ['GET', 'HEAD', 'PUT', 'POST', 'DELETE', 'OPTIONS'],
        responseHeader: ['*'],
        maxAgeSeconds: 3600
      }
    ]);
    console.log('[Storage] Bucket CORS successfully configured for all origins.');
  } catch (err) {
    console.warn('[Storage] Could not set bucket CORS automatically:', err);
  }
})();

/**
 * Universal CORS-enabled Card Image streamer
 * GET /cardImage?id=abc123 or GET /cardImage?path=cards/abc123.png
 */
export const cardImage = onRequest(
  {
    cors: true,
    region: 'us-central1'
  },
  async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.set('Access-Control-Allow-Headers', '*');

    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }

    const cardId = (req.query['id'] || req.query['cardId']) as string;
    if (!cardId) {
      res.status(400).send('Missing cardId');
      return;
    }

    try {
      const bucket = admin.storage().bucket();
      const file = bucket.file(`cards/${cardId}.png`);
      const [exists] = await file.exists();

      if (!exists) {
        res.status(404).send('Card image not found');
        return;
      }

      res.set('Content-Type', 'image/png');
      res.set('Cache-Control', 'public, max-age=86400, s-maxage=86400');
      file.createReadStream().pipe(res);
    } catch (err: any) {
      console.error('[cardImage] Error streaming card image:', err);
      res.status(500).send('Error streaming card image');
    }
  }
);

/**
 * Endpoint to look up existing profile by mobile number or mobileHash
 * POST { mobile: "9876543210" } or { mobileHash: "..." }
 */
export const lookupProfile = onRequest(
  {
    cors: true,
    region: 'us-central1'
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
      return;
    }

    try {
      const result = await handleLookupProfile(req.body);
      res.status(200).json(result);
    } catch (error: any) {
      console.error('[lookupProfile] Error:', error);
      res.status(400).json({
        error: error.message || 'Failed to lookup profile.'
      });
    }
  }
);

/**
 * Endpoint to save / update profile draft
 * POST { mobileHash: "...", name: "...", milestones: [...], ... }
 */
export const saveProfile = onRequest(
  {
    cors: true,
    region: 'us-central1'
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
      return;
    }

    try {
      const result = await handleSaveProfile(req.body);
      res.status(200).json(result);
    } catch (error: any) {
      console.error('[saveProfile] Error:', error);
      res.status(400).json({
        error: error.message || 'Failed to save profile draft.'
      });
    }
  }
);

/**
 * Endpoint to reset profile draft when user clicks "Start Over"
 * POST { mobileHash: "..." }
 */
export const resetProfile = onRequest(
  {
    cors: true,
    region: 'us-central1'
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
      return;
    }

    try {
      const result = await handleResetProfile(req.body);
      res.status(200).json(result);
    } catch (error: any) {
      console.error('[resetProfile] Error:', error);
      res.status(400).json({
        error: error.message || 'Failed to reset profile.'
      });
    }
  }
);

/**
 * Modern 2nd Gen HTTP Endpoint with built-in CORS to generate career progression card
 * Request: POST { "cardId": "abc123" } or { "profileId": "..." }
 */
export const generateCard = onRequest(
  {
    memory: '2GiB',
    timeoutSeconds: 120,
    cors: true,
    region: 'us-central1'
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
      return;
    }

    const { cardId, profileId, forceRegenerate } = req.body;
    const targetId = cardId || profileId;
    const isProfile = Boolean(profileId && !cardId);

    console.log(`[generateCard] Received request for: ${targetId} (isProfile: ${isProfile})`);

    if (!targetId || typeof targetId !== 'string') {
      res.status(400).json({ error: 'Missing or invalid cardId or profileId in request body.' });
      return;
    }

    try {
      const result = await generateCardImage(targetId, {
        isProfileId: isProfile,
        forceRegenerate: Boolean(forceRegenerate)
      });
      console.log(`[generateCard] Successfully processed card:`, result);
      res.status(200).json(result);
    } catch (error: any) {
      console.error(`[generateCard] Failed to generate card:`, error);
      res.status(500).json({
        success: false,
        error: error.message || 'Internal error while generating career card'
      });
    }
  }
);

/**
 * Server-side social share preview endpoint for crawlers
 * GET /shareCard?id=abc123
 */
export const shareCard = onRequest(
  {
    cors: true,
    region: 'us-central1'
  },
  async (req, res) => {
    const cardId = req.query['id'] as string;
    if (!cardId) {
      res.redirect('https://career-lavel-up.web.app/');
      return;
    }

    try {
      const doc = await admin.firestore().collection('cards').doc(cardId).get();
      if (!doc.exists) {
        res.redirect('https://career-lavel-up.web.app/');
        return;
      }

      const card = doc.data();
      const name = card?.name || 'Career Explorer';
      const headline = card?.headline ? ` - ${card.headline}` : '';
      const milestoneCount = (card?.milestones || []).length;
      const cleanImageUrl = `https://career-lavel-up.web.app/cardImage?id=${cardId}`;
      const title = `${name}'s Career Level Up Card (Level ${milestoneCount})${headline}`;
      const description = `Level ${milestoneCount} • ${card?.headline || 'View RPG progression journey, milestones, and abilities on Career Level Up!'}`;
      const appUrl = `https://career-lavel-up.web.app/view/${cardId}`;
      const canonicalShareUrl = `https://career-lavel-up.web.app/shareCard?id=${cardId}`;

      // Prevent caching stale cards on CDNs
      res.set('Cache-Control', 'public, max-age=300, s-maxage=600');

      const html = `<!DOCTYPE html>
<html lang="en" prefix="og: https://ogp.me/ns#">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  
  <!-- Open Graph / Facebook / LinkedIn / WhatsApp -->
  <meta property="og:site_name" content="Career Level Up">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${canonicalShareUrl}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${cleanImageUrl}">
  <meta property="og:image:secure_url" content="${cleanImageUrl}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1080">
  <meta property="og:image:height" content="1920">
  <meta property="og:image:alt" content="${title}">
  
  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${canonicalShareUrl}">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${cleanImageUrl}">
  
  <!-- Fallback styling and client-side redirection for humans -->
  <style>
    body {
      margin: 0;
      background: #0B1020;
      color: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      text-align: center;
      padding: 20px;
      box-sizing: border-box;
    }
    .card-preview {
      max-width: 320px;
      border-radius: 16px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
      margin-bottom: 20px;
    }
    .btn-view {
      display: inline-block;
      background: linear-gradient(135deg, #7C3AED, #06B6D4);
      color: white;
      text-decoration: none;
      padding: 12px 24px;
      border-radius: 12px;
      font-weight: bold;
      font-size: 1rem;
    }
  </style>

  <script>
    // Seamlessly redirect real users to the full interactive card view
    var isBot = /bot|crawl|spider|facebook|twitter|whatsapp|linkedin|pinterest|slack|telegram|discord/i.test(navigator.userAgent);
    if (!isBot) {
      window.location.replace('${appUrl}');
    }
  </script>
</head>
<body>
  ${cleanImageUrl ? `<img src="${cleanImageUrl}" alt="${title}" class="card-preview" />` : ''}
  <h1>${title}</h1>
  <p>${description}</p>
  <a href="${appUrl}" class="btn-view">⚡ View Full Interactive Card</a>
</body>
</html>`;

      res.status(200).send(html);
    } catch (err: any) {
      console.error('[shareCard] Error:', err);
      res.redirect(`https://career-lavel-up.web.app/card/${cardId}`);
    }
  }
);
