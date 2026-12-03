import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

// Load Firebase projectId from firebase-applet-config.json (works for verifyIdToken without IAM)
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
  projectId: string;
};

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

// Ephemeral process-level fallback if VAULT_ENCRYPTION_KEY is not set in environment secrets
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

function getVaultEncryptionKey(): Buffer {
  const configured = process.env.VAULT_ENCRYPTION_KEY?.trim();
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

interface AuthenticatedRequest extends Request {
  authUser?: DecodedIdToken;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in again.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Verified email account required.' });
      return;
    }
    req.authUser = decoded;
    next();
  } catch (err) {
    console.error('Auth verification error:', err instanceof Error ? err.message : err);
    res.status(401).json({ error: 'Invalid or expired session token. Please refresh and sign in.' });
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface WorkspaceContextInput {
  companyName?: string;
  parentCompany?: string;
  businessModel?: string;
  headquarters?: string;
  serviceRadiusMiles?: number;
  productsCatalog?: string;
  icpSummary?: string;
  brandVoiceSummary?: string;
  targetRoas?: number;
}

function buildWorkspaceContext(workspace?: WorkspaceContextInput): string {
  if (!workspace) {
    return 'Entity: Gavi AI Marketing LLC (subsidiary of Rollero Assets). Model: B2B_SAAS. Target ROAS: 4.35x.';
  }
  return [
    `Company: ${String(workspace.companyName || 'Gavi AI Marketing LLC').slice(0, 120)}`,
    `Parent/Group: ${String(workspace.parentCompany || 'Rollero Assets').slice(0, 120)}`,
    `Business Model: ${String(workspace.businessModel || 'B2B_SAAS').slice(0, 32)}`,
    `Headquarters: ${String(workspace.headquarters || 'Austin, TX').slice(0, 160)} (${Number(workspace.serviceRadiusMiles) || 50} mi radius)`,
    workspace.productsCatalog ? `Products/Catalog: ${String(workspace.productsCatalog).slice(0, 1000)}` : '',
    workspace.icpSummary ? `ICP: ${String(workspace.icpSummary).slice(0, 800)}` : '',
    workspace.brandVoiceSummary ? `Voice: ${String(workspace.brandVoiceSummary).slice(0, 800)}` : '',
    `Target ROAS Benchmark: ${Number(workspace.targetRoas) || 4.35}x`,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildKnowledgeContext(
  knowledgeFiles: Array<{ slug: string; title: string; content: string }> | undefined
): string {
  if (!Array.isArray(knowledgeFiles) || knowledgeFiles.length === 0) {
    return 'Brand Voice: Clear, authoritative, direct, ROI-focused.';
  }
  return knowledgeFiles
    .slice(0, 12)
    .map(
      (f) =>
        `[/${String(f.slug || '').slice(0, 32)} — ${String(f.title || '').slice(0, 120)}]\n${String(f.content || '').slice(0, 4000)}`
    )
    .join('\n\n');
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 800 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 300);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function maskSecret(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 8) {
    return '••••' + trimmed.slice(-2);
  }
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'gavi-ai-marketing', version: '2.0' });
  });

  // Protect all operational API endpoints with Firebase ID token verification
  app.use('/api', (req, res, next) => {
    if (req.path === '/health') {
      next();
      return;
    }
    void requireFirebaseAuth(req as AuthenticatedRequest, res, next);
  });

  // 1. Encrypted Client API Key Vaulting (AES-256-GCM, plaintext never persisted)
  app.post('/api/vault/encrypt', (req, res) => {
    try {
      const { provider, label, apiKey } = req.body ?? {};
      if (
        typeof provider !== 'string' ||
        typeof label !== 'string' ||
        typeof apiKey !== 'string'
      ) {
        res.status(400).json({ error: 'provider, label, and apiKey strings are required.' });
        return;
      }

      const cleanProvider = provider.trim().slice(0, 80);
      const cleanLabel = label.trim().slice(0, 120);
      const cleanKey = apiKey.trim();

      if (!cleanProvider || !cleanLabel || cleanKey.length < 4 || cleanKey.length > 512) {
        res.status(400).json({
          error: 'Provide a valid integration provider, label, and API key (4–512 characters).',
        });
        return;
      }

      const keyBytes = getVaultEncryptionKey();
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', keyBytes, iv);
      const encrypted = Buffer.concat([cipher.update(cleanKey, 'utf8'), cipher.final()]);
      const authTag = cipher.getAuthTag();

      res.json({
        provider: cleanProvider,
        label: cleanLabel,
        maskedPreview: maskSecret(cleanKey),
        ciphertext: encrypted.toString('base64'),
        iv: iv.toString('base64'),
        authTag: authTag.toString('base64'),
        algorithm: 'AES-256-GCM',
      });
    } catch (error) {
      console.error('Error in /api/vault/encrypt:', error);
      res.status(500).json({ error: 'Failed to encrypt integration credential.' });
    }
  });

  // 2. AI Onboarding Agent (Conversational + Structured Discovery Extraction)
  app.post('/api/onboarding/agent', async (req, res) => {
    try {
      const { message, currentProfile, conversationHistory } = req.body ?? {};
      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Onboarding message is required.' });
        return;
      }

      const ai = getAiClient();
      const historyLines = Array.isArray(conversationHistory)
        ? conversationHistory
            .slice(-8)
            .map(
              (m: { role?: string; text?: string }) =>
                `${m.role === 'user' ? 'Client' : 'Gavi Agent'}: ${String(m.text || '').slice(0, 800)}`
            )
            .join('\n')
        : '';

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `You are the Gavi AI Marketing v2.0 Onboarding Agent. Guide the client through setting up their isolated marketing command center.

CURRENT STRUCTURED PROFILE:
${JSON.stringify(currentProfile || {}, null, 2)}

RECENT CONVERSATION:
${historyLines}

LATEST CLIENT MESSAGE:
${message.trim().slice(0, 2000)}

Instructions:
1. Extract any new or updated company discovery details from the client's message into extractedUpdates:
   - businessModel MUST ONLY be one of: B2B_SAAS, ECOMMERCE_ETSY, ECOMMERCE_SHOPIFY, LOCAL_SERVICE (only include if clearly inferred or specified).
   - Extract companyName, headquarters (City, State/Country), serviceRadiusMiles (integer), productsCatalog, icpSummary, brandVoiceSummary, brandPrimaryColor (6-char hex), brandAccentColor (6-char hex), monthlyBudgetCap, dailyAdSpendLimit, targetRoas, maxCpa if mentioned or inferable.
2. Write a sharp, practical conversational reply (2–4 sentences) summarizing what you captured and asking for any remaining gaps (e.g. geo radius for local media, Etsy/Shopify product SKUs, daily ad limits, or channel credentials to vault).
3. Provide 3 short checklist items and set readyToProvision = true once companyName, businessModel, headquarters, and productsCatalog are populated.`,
          config: {
            systemInstruction:
              'You are a precision marketing systems onboarding architect for Gavi AI Marketing v2.0. Never ask the user for a Gemini or AI Studio API key.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                readyToProvision: { type: Type.BOOLEAN },
                suggestedChecklist: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                extractedUpdates: {
                  type: Type.OBJECT,
                  properties: {
                    companyName: { type: Type.STRING },
                    parentCompany: { type: Type.STRING },
                    businessModel: { type: Type.STRING },
                    headquarters: { type: Type.STRING },
                    serviceRadiusMiles: { type: Type.NUMBER },
                    productsCatalog: { type: Type.STRING },
                    icpSummary: { type: Type.STRING },
                    brandVoiceSummary: { type: Type.STRING },
                    brandPrimaryColor: { type: Type.STRING },
                    brandAccentColor: { type: Type.STRING },
                    monthlyBudgetCap: { type: Type.NUMBER },
                    dailyAdSpendLimit: { type: Type.NUMBER },
                    targetRoas: { type: Type.NUMBER },
                    maxCpa: { type: Type.NUMBER },
                  },
                },
              },
              required: ['reply', 'readyToProvision', 'suggestedChecklist', 'extractedUpdates'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/onboarding/agent:', error);
      const message = error instanceof Error ? error.message : 'Onboarding agent failed.';
      res.status(500).json({ error: message });
    }
  });

  // 3. Competitive Landscape & Market Signal Scanner
  app.post('/api/intelligence/scan', async (req, res) => {
    try {
      const { workspace, knowledgeFiles, existingCompetitors } = req.body ?? {};
      const ai = getAiClient();
      const wsContext = buildWorkspaceContext(workspace);
      const kbContext = buildKnowledgeContext(knowledgeFiles);

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Run a live competitive surveillance & market telemetry scan for this client workspace:

WORKSPACE PROFILE:
${wsContext}

BRAND KNOWLEDGE:
${kbContext}

EXISTING TRACKED COMPETITORS:
${Array.isArray(existingCompetitors) ? existingCompetitors.map((c: { name?: string }) => c.name).join(', ') : 'None yet'}

Return:
1. 2 realistic competitors (avoid duplicating existing names if possible) with 0-100 telemetry scores for Quadrant, Radar, and Heatmap visualization.
2. 3 concrete market signals across categories (competitor_move, roas_anomaly, regional_news, keyword_shift, viral_hook).
3. If a high-severity threat or budget opportunity exists, include a recommended HITL gate alert.`,
          config: {
            systemInstruction:
              'You are the Market Intelligence & Competitive Telemetry Engine for Gavi AI Marketing v2.0.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                competitors: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      domain: { type: Type.STRING },
                      positioningScore: { type: Type.NUMBER },
                      velocityScore: { type: Type.NUMBER },
                      paidEfficiency: { type: Type.NUMBER },
                      organicVelocity: { type: Type.NUMBER },
                      brandAuthority: { type: Type.NUMBER },
                      offerClarity: { type: Type.NUMBER },
                      localReach: { type: Type.NUMBER },
                      seoShare: { type: Type.NUMBER },
                      threatLevel: { type: Type.STRING },
                      keyDifferentiator: { type: Type.STRING },
                    },
                    required: [
                      'name',
                      'domain',
                      'positioningScore',
                      'velocityScore',
                      'paidEfficiency',
                      'organicVelocity',
                      'brandAuthority',
                      'offerClarity',
                      'localReach',
                      'seoShare',
                      'threatLevel',
                      'keyDifferentiator',
                    ],
                  },
                },
                signals: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      source: { type: Type.STRING },
                      category: { type: Type.STRING },
                      title: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      impactScore: { type: Type.NUMBER },
                      severity: { type: Type.STRING },
                    },
                    required: ['source', 'category', 'title', 'summary', 'impactScore', 'severity'],
                  },
                },
                hitlAlert: {
                  type: Type.OBJECT,
                  properties: {
                    shouldGate: { type: Type.BOOLEAN },
                    title: { type: Type.STRING },
                    context: { type: Type.STRING },
                    aiDraftResolution: { type: Type.STRING },
                  },
                  required: ['shouldGate'],
                },
              },
              required: ['competitors', 'signals', 'hitlAlert'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/intelligence/scan:', error);
      const message = error instanceof Error ? error.message : 'Market scan failed.';
      res.status(500).json({ error: message });
    }
  });

  // 4. Local Media Outreach Agent (Regional Newspapers & Television)
  app.post('/api/local-media/discover', async (req, res) => {
    try {
      const { workspace, campaignAngle, knowledgeFiles } = req.body ?? {};
      const ai = getAiClient();
      const wsContext = buildWorkspaceContext(workspace);
      const kbContext = buildKnowledgeContext(knowledgeFiles);

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `You are the Local Media Outreach Agent for Gavi AI Marketing v2.0.
Identify 4 realistic regional media outreach opportunities (2 regional newspapers and 2 local television affiliate stations) centered around the client's headquarters and service radius, and draft ready-to-review pitches.

CLIENT WORKSPACE:
${wsContext}

BRAND KNOWLEDGE:
${kbContext}

STORY / CAMPAIGN ANGLE:
${String(campaignAngle || 'Regional economic impact, customer transformation, and community spotlight.').slice(0, 600)}

For television targets, include a 45-60s broadcastScript with [0:00-0:15 ANCHOR INTRO], [0:15-0:40 B-ROLL & INTERVIEW], [0:40-0:60 LOWER THIRD & CTA].`,
          config: {
            systemInstruction:
              'You are a seasoned regional PR & Broadcast Media Producer. Tailor outlets realistically to the stated headquarters city/state and service radius.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                outlets: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      outletName: { type: Type.STRING },
                      outletType: { type: Type.STRING, description: 'newspaper or television' },
                      regionLabel: { type: Type.STRING },
                      distanceMiles: { type: Type.NUMBER },
                      deskBeat: { type: Type.STRING },
                      contactRole: { type: Type.STRING },
                      pitchTitle: { type: Type.STRING },
                      pitchBody: { type: Type.STRING },
                      broadcastScript: { type: Type.STRING },
                    },
                    required: [
                      'outletName',
                      'outletType',
                      'regionLabel',
                      'distanceMiles',
                      'deskBeat',
                      'contactRole',
                      'pitchTitle',
                      'pitchBody',
                    ],
                  },
                },
              },
              required: ['outlets'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/local-media/discover:', error);
      const message = error instanceof Error ? error.message : 'Local media discovery failed.';
      res.status(500).json({ error: message });
    }
  });

  // 5. Run a specific autonomous marketing pod / agent
  app.post('/api/agents/run', async (req, res) => {
    try {
      const { podId, podName, agentName, objective, knowledgeFiles, workspace } = req.body ?? {};
      if (!podId || !agentName || !objective) {
        res.status(400).json({ error: 'podId, agentName, and objective are required.' });
        return;
      }

      const ai = getAiClient();
      const wsContext = buildWorkspaceContext(workspace);
      const kbContext = buildKnowledgeContext(knowledgeFiles);

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `You are "${agentName}" operating inside the "${podName || podId}" pod.

WORKSPACE PROFILE:
${wsContext}

BRAND SYSTEM OF RECORD:
${kbContext}

OPERATOR OBJECTIVE:
${String(objective).slice(0, 1000)}

Execute your autonomous marketing workflow and return 2 concrete, publish-ready deliverables tailored to the client's exact business model and brand kit. For video/audio deliverables, format the body with timestamped scene beats like [0:00-0:05 HOOK] ... and set mediaType to 'video' or 'audio' and mediaDurationSec (e.g. 45). Also evaluate whether any output triggers a mandatory Human-in-the-Loop (HITL) gate.`,
          config: {
            systemInstruction:
              'You are an autonomous multi-channel marketing agent in Gavi AI Marketing v2.0. Produce authentic deliverables aligned strictly with the client business model, brand voice, and compliance rules.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                runSummary: { type: Type.STRING },
                deliverables: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      channel: { type: Type.STRING },
                      format: { type: Type.STRING },
                      title: { type: Type.STRING },
                      body: { type: Type.STRING },
                      cta: { type: Type.STRING },
                      mediaType: {
                        type: Type.STRING,
                        description: 'video, audio, visual, article, social, or print_tv',
                      },
                      mediaDurationSec: { type: Type.NUMBER },
                      requiresApproval: { type: Type.BOOLEAN },
                      scheduledFor: { type: Type.STRING },
                    },
                    required: [
                      'channel',
                      'format',
                      'title',
                      'body',
                      'cta',
                      'mediaType',
                      'requiresApproval',
                    ],
                  },
                },
                interruption: {
                  type: Type.OBJECT,
                  properties: {
                    shouldInterrupt: { type: Type.BOOLEAN },
                    triggerType: { type: Type.STRING },
                    title: { type: Type.STRING },
                    context: { type: Type.STRING },
                    sourceChannel: { type: Type.STRING },
                    severity: { type: Type.STRING },
                    aiDraftResolution: { type: Type.STRING },
                  },
                  required: ['shouldInterrupt'],
                },
              },
              required: ['runSummary', 'deliverables', 'interruption'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/agents/run:', error);
      const message = error instanceof Error ? error.message : 'Failed to run autonomous agent.';
      res.status(500).json({ error: message });
    }
  });

  // 6. Full Autonomous Autopilot Sprint + Morning Brief Generator
  app.post('/api/agents/autopilot', async (req, res) => {
    try {
      const { focusTheme, knowledgeFiles, currentCounts, workspace } = req.body ?? {};
      const ai = getAiClient();
      const wsContext = buildWorkspaceContext(workspace);
      const kbContext = buildKnowledgeContext(knowledgeFiles);

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Execute a synchronized autonomous marketing sprint across the 7 pods.

WORKSPACE PROFILE:
${wsContext}

BRAND SYSTEM OF RECORD:
${kbContext}

SPRINT FOCUS:
${String(focusTheme || 'Full-funnel autonomous growth sprint driving qualified pipeline & 4.35x+ ROAS.').slice(0, 1000)}

CURRENT DAILY COUNTS:
${JSON.stringify(currentCounts || { postsWritten: 10, videosPosted: 4, commentsReplied: 120, callsBooked: 5, waitingOnYou: 2 })}

Generate:
1) 4 multi-channel deliverables spanning different pods (including at least 1 timestamped video script with mediaType='video' and mediaDurationSec=45).
2) 1 realistic mandatory HITL gate interruption that pauses for operator review in the Approval Desk.
3) 1 newly captured inbound lead tailored to the client's business model.
4) A crisp executive morning-brief.md report summarizing autonomous actions, ROAS/pipeline impact, and pending HITL gates.`,
          config: {
            systemInstruction:
              'You are the central orchestrator of Gavi AI Marketing v2.0. Deliver structured, immediately actionable marketing assets and an accurate morning brief.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                sprintSummary: { type: Type.STRING },
                deliverables: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      podId: { type: Type.STRING },
                      agentName: { type: Type.STRING },
                      channel: { type: Type.STRING },
                      format: { type: Type.STRING },
                      title: { type: Type.STRING },
                      body: { type: Type.STRING },
                      cta: { type: Type.STRING },
                      mediaType: { type: Type.STRING },
                      mediaDurationSec: { type: Type.NUMBER },
                      status: { type: Type.STRING },
                    },
                    required: [
                      'podId',
                      'agentName',
                      'channel',
                      'format',
                      'title',
                      'body',
                      'cta',
                      'mediaType',
                      'status',
                    ],
                  },
                },
                interruption: {
                  type: Type.OBJECT,
                  properties: {
                    triggerType: { type: Type.STRING },
                    title: { type: Type.STRING },
                    context: { type: Type.STRING },
                    sourceChannel: { type: Type.STRING },
                    severity: { type: Type.STRING },
                    aiDraftResolution: { type: Type.STRING },
                  },
                  required: [
                    'triggerType',
                    'title',
                    'context',
                    'sourceChannel',
                    'severity',
                    'aiDraftResolution',
                  ],
                },
                lead: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    company: { type: Type.STRING },
                    contactHandle: { type: Type.STRING },
                    sourceChannel: { type: Type.STRING },
                    intentSummary: { type: Type.STRING },
                    score: { type: Type.NUMBER },
                    tier: { type: Type.STRING },
                    dealValue: { type: Type.NUMBER },
                    aiQualificationNote: { type: Type.STRING },
                    nextAction: { type: Type.STRING },
                  },
                  required: [
                    'name',
                    'company',
                    'contactHandle',
                    'sourceChannel',
                    'intentSummary',
                    'score',
                    'tier',
                    'dealValue',
                    'aiQualificationNote',
                    'nextAction',
                  ],
                },
                morningBriefMarkdown: { type: Type.STRING },
                metricsIncrement: {
                  type: Type.OBJECT,
                  properties: {
                    postsWritten: { type: Type.NUMBER },
                    videosPosted: { type: Type.NUMBER },
                    commentsReplied: { type: Type.NUMBER },
                    callsBooked: { type: Type.NUMBER },
                  },
                  required: ['postsWritten', 'videosPosted', 'commentsReplied', 'callsBooked'],
                },
              },
              required: [
                'sprintSummary',
                'deliverables',
                'interruption',
                'lead',
                'morningBriefMarkdown',
                'metricsIncrement',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/agents/autopilot:', error);
      const message = error instanceof Error ? error.message : 'Failed to run autopilot sprint.';
      res.status(500).json({ error: message });
    }
  });

  // 7. Score a Lead against /offer and /audience
  app.post('/api/leads/score', async (req, res) => {
    try {
      const { lead, knowledgeFiles, workspace } = req.body ?? {};
      if (!lead || !lead.name) {
        res.status(400).json({ error: 'Lead object is required.' });
        return;
      }

      const ai = getAiClient();
      const wsContext = buildWorkspaceContext(workspace);
      const kbContext = buildKnowledgeContext(knowledgeFiles);

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `You are the Lead Scorer & Call Booker agent.

WORKSPACE PROFILE:
${wsContext}

BRAND KNOWLEDGE:
${kbContext}

INBOUND LEAD:
Name: ${String(lead.name).slice(0, 120)}
Company: ${String(lead.company || '').slice(0, 120)}
Channel: ${String(lead.sourceChannel || '').slice(0, 64)}
Contact: ${String(lead.contactHandle || '').slice(0, 180)}
Intent Summary: ${String(lead.intentSummary || '').slice(0, 1500)}
Estimated Deal Value: $${Number(lead.dealValue) || 0}

Evaluate ICP fit, urgency, and recommended conversion action.`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.NUMBER },
                tier: { type: Type.STRING, description: 'hot, warm, or nurture' },
                aiQualificationNote: { type: Type.STRING },
                nextAction: { type: Type.STRING },
                recommendedStage: {
                  type: Type.STRING,
                  description: 'scored, call_booked, or payment_sent',
                },
              },
              required: ['score', 'tier', 'aiQualificationNote', 'nextAction', 'recommendedStage'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/leads/score:', error);
      const message = error instanceof Error ? error.message : 'Failed to score lead.';
      res.status(500).json({ error: message });
    }
  });

  // 8. Draft or refine resolution for a HITL approval interruption
  app.post('/api/agents/resolve-interruption', async (req, res) => {
    try {
      const { interruption, operatorGuidance, knowledgeFiles, workspace } = req.body ?? {};
      if (!interruption) {
        res.status(400).json({ error: 'Interruption object is required.' });
        return;
      }

      const ai = getAiClient();
      const wsContext = buildWorkspaceContext(workspace);
      const kbContext = buildKnowledgeContext(knowledgeFiles);

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `You are the HITL Escalation & Approval Desk agent.

WORKSPACE PROFILE:
${wsContext}

BRAND KNOWLEDGE:
${kbContext}

INTERRUPTION DETAILS:
Type: ${String(interruption.triggerType || '').slice(0, 40)}
Channel: ${String(interruption.sourceChannel || '').slice(0, 64)}
Title: ${String(interruption.title || '').slice(0, 200)}
Context: ${String(interruption.context || '').slice(0, 2000)}

OPERATOR GUIDANCE:
${String(operatorGuidance || 'Provide a compliant, de-escalating, brand-aligned response or rewrite ready for immediate execution.').slice(0, 1000)}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                draftResolution: { type: Type.STRING },
                recommendedStatus: { type: Type.STRING },
              },
              required: ['draftResolution', 'recommendedStatus'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/agents/resolve-interruption:', error);
      const message = error instanceof Error ? error.message : 'Failed to draft resolution.';
      res.status(500).json({ error: message });
    }
  });

  // Vite middleware for dev, static dist for production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gavi AI Marketing v2.0 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Gavi AI Marketing server:', err);
  process.exit(1);
});
