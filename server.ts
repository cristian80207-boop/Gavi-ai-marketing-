import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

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

function buildKnowledgeContext(knowledgeFiles: Array<{ slug: string; title: string; content: string }>): string {
  if (!Array.isArray(knowledgeFiles) || knowledgeFiles.length === 0) {
    return 'Company: Gavi AI Marketing LLC (a subsidiary of Rollero Assets). Voice: Clear, authoritative, direct, ROI-focused.';
  }
  return knowledgeFiles
    .map((f) => `[/${f.slug} — ${f.title}]\n${f.content}`)
    .join('\n\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'gavi-ai-marketing' });
  });

  // 1. Run a specific autonomous marketing pod / agent
  app.post('/api/agents/run', async (req, res) => {
    try {
      const { podId, podName, agentName, objective, knowledgeFiles } = req.body ?? {};
      if (!podId || !agentName || !objective) {
        res.status(400).json({ error: 'podId, agentName, and objective are required.' });
        return;
      }

      const ai = getAiClient();
      const kbContext = buildKnowledgeContext(knowledgeFiles);

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `You are "${agentName}" operating inside the "${podName || podId}" pod for Gavi AI Marketing LLC (a subsidiary of Rollero Assets).

BRAND SYSTEM OF RECORD:
${kbContext}

OPERATOR OBJECTIVE:
${objective}

Execute your autonomous marketing workflow and return 2 concrete, publish-ready deliverables tailored to Gavi AI Marketing LLC and Rollero Assets. Also evaluate whether any output triggers a human-in-the-loop interruption (for example: risky_claim if aggressive financial/ROI guarantees appear, unlicensed_music if audio/trending sound is referenced, post_viral, hot_lead, or customer_wants_person). Only create an interruption if genuinely warranted by the objective or draft.`,
        config: {
          systemInstruction:
            'You are an autonomous B2B & growth marketing agent for Gavi AI Marketing LLC, a subsidiary of Rollero Assets. Produce crisp, authentic, non-generic marketing deliverables aligned strictly with the brand voice and compliance rules.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              runSummary: {
                type: Type.STRING,
                description: 'Concise 2-sentence summary of what the agent produced and why.',
              },
              deliverables: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    channel: {
                      type: Type.STRING,
                      description: 'Must be one of: TikTok, YouTube, Instagram, LinkedIn, Email, Website, Search',
                    },
                    format: {
                      type: Type.STRING,
                      description: 'Format label such as Short Video Script, LinkedIn Post, SEO Guide, Email Sequence',
                    },
                    title: { type: Type.STRING },
                    body: { type: Type.STRING },
                    cta: { type: Type.STRING },
                    requiresApproval: { type: Type.BOOLEAN },
                    scheduledFor: { type: Type.STRING },
                  },
                  required: ['channel', 'format', 'title', 'body', 'cta', 'requiresApproval'],
                },
              },
              interruption: {
                type: Type.OBJECT,
                properties: {
                  shouldInterrupt: { type: Type.BOOLEAN },
                  triggerType: {
                    type: Type.STRING,
                    description:
                      'One of: customer_wants_person, angry_comment, risky_claim, post_viral, hot_lead, unlicensed_music, unsubscribe_spike, credits_low',
                  },
                  title: { type: Type.STRING },
                  context: { type: Type.STRING },
                  sourceChannel: { type: Type.STRING },
                  severity: { type: Type.STRING, description: 'high, medium, or low' },
                  aiDraftResolution: { type: Type.STRING },
                },
                required: ['shouldInterrupt'],
              },
            },
            required: ['runSummary', 'deliverables', 'interruption'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/agents/run:', error);
      const message = error instanceof Error ? error.message : 'Failed to run autonomous agent.';
      res.status(500).json({ error: message });
    }
  });

  // 2. Full Autonomous Autopilot Sprint + Morning Brief Generator
  app.post('/api/agents/autopilot', async (req, res) => {
    try {
      const { focusTheme, knowledgeFiles, currentCounts } = req.body ?? {};
      const ai = getAiClient();
      const kbContext = buildKnowledgeContext(knowledgeFiles);

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Execute a synchronized autonomous marketing sprint across the 7 pods of Gavi AI Marketing LLC (subsidiary of Rollero Assets).

BRAND SYSTEM OF RECORD:
${kbContext}

SPRINT FOCUS:
${focusTheme || 'Full-funnel autonomous growth sprint driving qualified leads for Gavi AI Marketing LLC & Rollero Assets.'}

CURRENT DAILY COUNTS:
${JSON.stringify(currentCounts || { postsWritten: 10, videosPosted: 4, commentsReplied: 120, callsBooked: 5, waitingOnYou: 2 })}

Generate:
1) 4 multi-channel deliverables spanning different pods (research, creative, email, search).
2) 1 realistic human-handoff interruption that needs operator review in the Approval Desk.
3) 1 newly captured inbound lead for the Leads & Booking pod with score and qualification note.
4) A crisp executive morning-brief.md report summarizing autonomous actions, pipeline impact, and the items waiting on the operator.`,
        config: {
          systemInstruction:
            'You are the central orchestrator of Gavi AI Marketing LLC (subsidiary of Rollero Assets). Deliver structured, immediately actionable marketing assets and an accurate morning brief.',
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
                    status: { type: Type.STRING },
                  },
                  required: ['podId', 'agentName', 'channel', 'format', 'title', 'body', 'cta', 'status'],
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
                required: ['triggerType', 'title', 'context', 'sourceChannel', 'severity', 'aiDraftResolution'],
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
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/agents/autopilot:', error);
      const message = error instanceof Error ? error.message : 'Failed to run autopilot sprint.';
      res.status(500).json({ error: message });
    }
  });

  // 3. Score a Lead against /offer and /audience
  app.post('/api/leads/score', async (req, res) => {
    try {
      const { lead, knowledgeFiles } = req.body ?? {};
      if (!lead || !lead.name) {
        res.status(400).json({ error: 'Lead object is required.' });
        return;
      }

      const ai = getAiClient();
      const kbContext = buildKnowledgeContext(knowledgeFiles);

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `You are the Lead Scorer & Call Booker agent for Gavi AI Marketing LLC (subsidiary of Rollero Assets).

BRAND KNOWLEDGE:
${kbContext}

INBOUND LEAD:
Name: ${lead.name}
Company: ${lead.company}
Channel: ${lead.sourceChannel}
Contact: ${lead.contactHandle}
Intent Summary: ${lead.intentSummary}
Estimated Deal Value: $${lead.dealValue ?? 0}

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
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/leads/score:', error);
      const message = error instanceof Error ? error.message : 'Failed to score lead.';
      res.status(500).json({ error: message });
    }
  });

  // 4. Draft or refine resolution for a human-handoff interruption
  app.post('/api/agents/resolve-interruption', async (req, res) => {
    try {
      const { interruption, operatorGuidance, knowledgeFiles } = req.body ?? {};
      if (!interruption) {
        res.status(400).json({ error: 'Interruption object is required.' });
        return;
      }

      const ai = getAiClient();
      const kbContext = buildKnowledgeContext(knowledgeFiles);

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `You are the Escalation & Approval Desk agent for Gavi AI Marketing LLC (subsidiary of Rollero Assets).

BRAND KNOWLEDGE:
${kbContext}

INTERRUPTION DETAILS:
Type: ${interruption.triggerType}
Channel: ${interruption.sourceChannel}
Title: ${interruption.title}
Context: ${interruption.context}

OPERATOR GUIDANCE:
${operatorGuidance || 'Provide a compliant, de-escalating, brand-aligned response or rewrite ready for immediate execution.'}`,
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
      });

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
    console.log(`Gavi AI Marketing server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Gavi AI Marketing server:', err);
  process.exit(1);
});
