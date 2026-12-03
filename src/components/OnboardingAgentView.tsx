import React, { useState } from 'react';
import { CheckCircle2, KeyRound, Lock, Plus, Send, Sparkles } from 'lucide-react';
import { authorizedPost } from '../lib/apiClient';
import {
  BUSINESS_MODEL_META,
  type BusinessModelType,
  type WorkspaceDoc,
} from '../types/marketing';

export interface VaultKeyDraft {
  provider: string;
  label: string;
  maskedPreview: string;
  ciphertext: string;
  iv: string;
  authTag: string;
  algorithm: 'AES-256-GCM';
}

export interface OnboardingSubmission {
  mode: 'create_new' | 'update_current';
  companyName: string;
  parentCompany: string;
  businessModel: BusinessModelType;
  headquarters: string;
  serviceRadiusMiles: number;
  productsCatalog: string;
  icpSummary: string;
  brandVoiceSummary: string;
  brandPrimaryColor: string;
  brandAccentColor: string;
  monthlyBudgetCap: number;
  dailyAdSpendLimit: number;
  targetRoas: number;
  maxCpa: number;
  hitlGatePaidAds: boolean;
  hitlGateLocalMedia: boolean;
  hitlGateDiscounts: boolean;
  vaultedKeys: VaultKeyDraft[];
}

interface OnboardingAgentViewProps {
  currentWorkspace: WorkspaceDoc | null;
  onProvisionWorkspace: (payload: OnboardingSubmission) => Promise<void>;
}

interface ChatTurn {
  role: 'assistant' | 'user';
  text: string;
}

const ARCHETYPE_PRESETS: Array<{
  label: string;
  prompt: string;
  patch: Partial<OnboardingSubmission>;
}> = [
  {
    label: 'Etsy Handmade Store',
    prompt:
      'We run Hearth & Timber Goods, an Etsy handmade walnut homeware shop in Portland, OR shipping nationally with a 40-mile local studio pickup radius. Budget $4,000/mo, daily ad cap $130, 4.35x ROAS.',
    patch: {
      companyName: 'Hearth & Timber Goods',
      parentCompany: 'Independent Etsy Studio',
      businessModel: 'ECOMMERCE_ETSY',
      headquarters: 'Portland, OR',
      serviceRadiusMiles: 40,
      productsCatalog: 'Hand-turned walnut serving boards ($85), modular desk trays ($64), custom gift sets ($140)',
      icpSummary: 'Design-conscious homeowners, wedding gift buyers, and interior stylists aged 28–52',
      brandVoiceSummary: 'Warm, tactile craftsmanship, sustainable forestry transparency, zero mass-retail jargon',
      brandPrimaryColor: '#292524',
      brandAccentColor: '#B45309',
      monthlyBudgetCap: 4000,
      dailyAdSpendLimit: 130,
      targetRoas: 4.35,
      maxCpa: 28,
    },
  },
  {
    label: 'Local Service Firm',
    prompt:
      'We are Summit Air & Solar in Denver, CO serving a 45-mile radius for residential HVAC & heat-pump installs. Monthly budget $9,500, daily ad cap $300, target 4.35x ROAS.',
    patch: {
      companyName: 'Summit Air & Solar',
      parentCompany: 'Summit Home Group',
      businessModel: 'LOCAL_SERVICE',
      headquarters: 'Denver, CO',
      serviceRadiusMiles: 45,
      productsCatalog: 'High-efficiency heat pump retrofits ($6,800), seasonal tune-up plans ($199/yr), solar battery pairing',
      icpSummary: 'Front Range homeowners upgrading aging HVAC systems and seeking utility rebate maximization',
      brandVoiceSummary: 'Neighborly, transparent flat-rate pricing, licensed engineering confidence',
      brandPrimaryColor: '#0F172A',
      brandAccentColor: '#0284C7',
      monthlyBudgetCap: 9500,
      dailyAdSpendLimit: 300,
      targetRoas: 4.35,
      maxCpa: 220,
    },
  },
  {
    label: 'Shopify D2C Brand',
    prompt:
      'We run Kova Botanicals, a clean skincare Shopify D2C store based in San Diego, CA with a $12,000/mo budget and $400 daily paid ad cap targeting 4.35x ROAS.',
    patch: {
      companyName: 'Kova Botanicals',
      parentCompany: 'Kova Wellness Inc.',
      businessModel: 'ECOMMERCE_SHOPIFY',
      headquarters: 'San Diego, CA',
      serviceRadiusMiles: 60,
      productsCatalog: 'Marine Peptide Serum ($68), Barrier Repair Cream ($54), 3-Step Starter Kit ($138)',
      icpSummary: 'Ingredient-literate skincare buyers seeking clinical efficacy without synthetic fragrance',
      brandVoiceSummary: 'Clinical-clean, evidence-led, calm editorial clarity',
      brandPrimaryColor: '#1E293B',
      brandAccentColor: '#059669',
      monthlyBudgetCap: 12000,
      dailyAdSpendLimit: 400,
      targetRoas: 4.35,
      maxCpa: 36,
    },
  },
];

export const OnboardingAgentView: React.FC<OnboardingAgentViewProps> = ({
  currentWorkspace,
  onProvisionWorkspace,
}) => {
  const [mode, setMode] = useState<'create_new' | 'update_current'>('create_new');
  const [companyName, setCompanyName] = useState(
    currentWorkspace?.companyName || 'Gavi AI Marketing LLC'
  );
  const [parentCompany, setParentCompany] = useState(
    currentWorkspace?.parentCompany || 'Rollero Assets'
  );
  const [businessModel, setBusinessModel] = useState<BusinessModelType>(
    currentWorkspace?.businessModel || 'B2B_SAAS'
  );
  const [headquarters, setHeadquarters] = useState(
    currentWorkspace?.headquarters || 'Austin, TX'
  );
  const [serviceRadiusMiles, setServiceRadiusMiles] = useState(
    String(currentWorkspace?.serviceRadiusMiles ?? 75)
  );
  const [productsCatalog, setProductsCatalog] = useState(
    currentWorkspace?.productsCatalog ||
      'Autonomous 7-Pod Growth Engine ($4,500/mo), Multi-Brand Portfolio Rollout ($18,000/qtr)'
  );
  const [icpSummary, setIcpSummary] = useState(
    currentWorkspace?.icpSummary ||
      'Founders, Growth VPs, Etsy/Shopify store owners, and regional service operators'
  );
  const [brandVoiceSummary, setBrandVoiceSummary] = useState(
    currentWorkspace?.brandVoiceSummary ||
      'Authoritative, unit-economics-first, zero hype'
  );
  const [brandPrimaryColor, setBrandPrimaryColor] = useState(
    currentWorkspace?.brandPrimaryColor || '#0F172A'
  );
  const [brandAccentColor, setBrandAccentColor] = useState(
    currentWorkspace?.brandAccentColor || '#1D4ED8'
  );

  const [monthlyBudgetCap, setMonthlyBudgetCap] = useState(
    String(currentWorkspace?.monthlyBudgetCap ?? 15000)
  );
  const [dailyAdSpendLimit, setDailyAdSpendLimit] = useState(
    String(currentWorkspace?.dailyAdSpendLimit ?? 500)
  );
  const [targetRoas, setTargetRoas] = useState(
    String(currentWorkspace?.targetRoas ?? 4.35)
  );
  const [maxCpa, setMaxCpa] = useState(String(currentWorkspace?.maxCpa ?? 180));
  const [hitlGatePaidAds, setHitlGatePaidAds] = useState(
    currentWorkspace?.hitlGatePaidAds ?? true
  );
  const [hitlGateLocalMedia, setHitlGateLocalMedia] = useState(
    currentWorkspace?.hitlGateLocalMedia ?? true
  );
  const [hitlGateDiscounts, setHitlGateDiscounts] = useState(
    currentWorkspace?.hitlGateDiscounts ?? true
  );

  // Encrypted key vaulting state (client third-party marketing channels only)
  const [vaultProvider, setVaultProvider] = useState('Meta Ads');
  const [vaultLabel, setVaultLabel] = useState('Primary Ad Account Token');
  const [vaultSecretInput, setVaultSecretInput] = useState('');
  const [vaultedKeys, setVaultedKeys] = useState<VaultKeyDraft[]>([]);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);

  // Conversational AI Onboarding Agent state
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      text: 'Tell me about the business you want to onboard—your business model (B2B SaaS, Etsy, Shopify, or Local Service), headquarters & geo radius, core products, and budget rules. I will structure your isolated workspace and System of Record automatically.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [agentBusy, setAgentBusy] = useState(false);
  const [checklist, setChecklist] = useState<string[]>([
    'Confirm business model & headquarters radius',
    'Set client-isolated budget cap & 4.35x ROAS target',
    'Vault external channel credentials (optional)',
  ]);
  const [provisioning, setProvisioning] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  const applyExtractedUpdates = (u: Record<string, unknown>) => {
    if (typeof u.companyName === 'string' && u.companyName.trim()) setCompanyName(u.companyName);
    if (typeof u.parentCompany === 'string' && u.parentCompany.trim())
      setParentCompany(u.parentCompany);
    if (
      u.businessModel === 'B2B_SAAS' ||
      u.businessModel === 'ECOMMERCE_ETSY' ||
      u.businessModel === 'ECOMMERCE_SHOPIFY' ||
      u.businessModel === 'LOCAL_SERVICE'
    ) {
      setBusinessModel(u.businessModel);
    }
    if (typeof u.headquarters === 'string' && u.headquarters.trim())
      setHeadquarters(u.headquarters);
    if (typeof u.serviceRadiusMiles === 'number' && Number.isFinite(u.serviceRadiusMiles)) {
      setServiceRadiusMiles(String(Math.round(u.serviceRadiusMiles)));
    }
    if (typeof u.productsCatalog === 'string' && u.productsCatalog.trim())
      setProductsCatalog(u.productsCatalog);
    if (typeof u.icpSummary === 'string' && u.icpSummary.trim()) setIcpSummary(u.icpSummary);
    if (typeof u.brandVoiceSummary === 'string' && u.brandVoiceSummary.trim())
      setBrandVoiceSummary(u.brandVoiceSummary);
    if (typeof u.brandPrimaryColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(u.brandPrimaryColor)) {
      setBrandPrimaryColor(u.brandPrimaryColor);
    }
    if (typeof u.brandAccentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(u.brandAccentColor)) {
      setBrandAccentColor(u.brandAccentColor);
    }
    if (typeof u.monthlyBudgetCap === 'number' && u.monthlyBudgetCap > 0) {
      setMonthlyBudgetCap(String(Math.round(u.monthlyBudgetCap)));
    }
    if (typeof u.dailyAdSpendLimit === 'number' && u.dailyAdSpendLimit > 0) {
      setDailyAdSpendLimit(String(Math.round(u.dailyAdSpendLimit)));
    }
    if (typeof u.targetRoas === 'number' && u.targetRoas >= 0.5) {
      setTargetRoas(String(u.targetRoas));
    }
    if (typeof u.maxCpa === 'number' && u.maxCpa > 0) {
      setMaxCpa(String(Math.round(u.maxCpa)));
    }
  };

  const sendMessageToAgent = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;
    setAgentError(null);
    const nextHistory: ChatTurn[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    setChatInput('');
    setAgentBusy(true);

    try {
      const data = await authorizedPost<{
        reply: string;
        readyToProvision: boolean;
        suggestedChecklist: string[];
        extractedUpdates: Record<string, unknown>;
      }>('/api/onboarding/agent', {
        message: trimmed,
        currentProfile: {
          companyName,
          parentCompany,
          businessModel,
          headquarters,
          serviceRadiusMiles: Number(serviceRadiusMiles) || 50,
          productsCatalog,
          icpSummary,
          brandVoiceSummary,
          brandPrimaryColor,
          brandAccentColor,
          monthlyBudgetCap: Number(monthlyBudgetCap) || 15000,
          dailyAdSpendLimit: Number(dailyAdSpendLimit) || 500,
          targetRoas: Number(targetRoas) || 4.35,
          maxCpa: Number(maxCpa) || 180,
        },
        conversationHistory: nextHistory,
      });

      if (data.extractedUpdates) {
        applyExtractedUpdates(data.extractedUpdates);
      }
      if (Array.isArray(data.suggestedChecklist) && data.suggestedChecklist.length > 0) {
        setChecklist(data.suggestedChecklist);
      }
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply || 'Profile updated. Review the structured configuration on the right.',
        },
      ]);
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'Onboarding agent failed.');
    } finally {
      setAgentBusy(false);
    }
  };

  const handleApplyPreset = (preset: (typeof ARCHETYPE_PRESETS)[number]) => {
    applyExtractedUpdates(preset.patch as Record<string, unknown>);
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: preset.prompt },
      {
        role: 'assistant',
        text: `Loaded ${preset.label} discovery template for ${preset.patch.companyName} (${preset.patch.headquarters}, ${preset.patch.serviceRadiusMiles}mi radius). Review brand kit colors, budget caps, or vault channel tokens before provisioning.`,
      },
    ]);
  };

  const handleEncryptAndStageKey = async () => {
    setVaultError(null);
    if (!vaultSecretInput.trim() || !vaultLabel.trim()) {
      setVaultError('Enter a label and credential token to encrypt.');
      return;
    }
    setVaultBusy(true);
    try {
      const encrypted = await authorizedPost<VaultKeyDraft>('/api/vault/encrypt', {
        provider: vaultProvider,
        label: vaultLabel.trim(),
        apiKey: vaultSecretInput.trim(),
      });
      setVaultedKeys((prev) => [...prev, encrypted]);
      setVaultSecretInput('');
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : 'Encryption failed.');
    } finally {
      setVaultBusy(false);
    }
  };

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    setProvisioning(true);
    setAgentError(null);
    try {
      await onProvisionWorkspace({
        mode,
        companyName: companyName.trim() || 'Gavi Client Brand',
        parentCompany: parentCompany.trim() || 'Rollero Assets',
        businessModel,
        headquarters: headquarters.trim() || 'Austin, TX',
        serviceRadiusMiles: Number(serviceRadiusMiles) || 50,
        productsCatalog: productsCatalog.trim(),
        icpSummary: icpSummary.trim(),
        brandVoiceSummary: brandVoiceSummary.trim(),
        brandPrimaryColor,
        brandAccentColor,
        monthlyBudgetCap: Number(monthlyBudgetCap) || 15000,
        dailyAdSpendLimit: Number(dailyAdSpendLimit) || 500,
        targetRoas: Number(targetRoas) || 4.35,
        maxCpa: Number(maxCpa) || 180,
        hitlGatePaidAds,
        hitlGateLocalMedia,
        hitlGateDiscounts,
        vaultedKeys,
      });
      setVaultedKeys([]);
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'Provisioning failed.');
    } finally {
      setProvisioning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            AI Onboarding Agent · Client Discovery &amp; Key Vault
          </h2>
          <p className="text-sm text-slate-600">
            Conversational + structured setup for B2B SaaS, Etsy, Shopify, and Local Service clients.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setMode('create_new')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              mode === 'create_new'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Provision New Client Tenant
          </button>
          <button
            type="button"
            onClick={() => setMode('update_current')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              mode === 'update_current'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Update Current Workspace
          </button>
        </div>
      </div>

      {agentError && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-xs">
          {agentError}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Conversational AI Onboarding Agent */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-700" />
              <span className="text-sm font-semibold text-slate-900">
                Conversational Discovery Agent
              </span>
            </div>
            <span className="text-xs font-mono text-slate-500">Live Extraction</span>
          </div>

          {/* Quick Archetype Templates */}
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2">
            <div className="text-[11px] font-medium text-slate-500">
              Quick-Fill Client Archetypes:
            </div>
            <div className="flex flex-wrap gap-2">
              {ARCHETYPE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Conversation Thread */}
          <div className="p-5 space-y-3 max-h-[380px] overflow-y-auto bg-white">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-slate-900 text-white ml-6'
                    : 'bg-slate-50 border border-slate-200 text-slate-800 mr-6'
                }`}
              >
                <div className="font-mono text-[10px] opacity-70 mb-1">
                  {m.role === 'user' ? 'OPERATOR' : 'GAVI ONBOARDING AGENT'}
                </div>
                {m.text}
              </div>
            ))}
          </div>

          {/* Suggested Checklist */}
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 space-y-1.5">
            {checklist.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2 text-xs text-slate-600">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* Chat Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessageToAgent(chatInput);
            }}
            className="p-4 border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Describe company, Etsy/Shopify SKUs, geo radius, or budget..."
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
            <button
              type="submit"
              disabled={agentBusy || !chatInput.trim()}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{agentBusy ? 'Thinking...' : 'Send'}</span>
            </button>
          </form>
        </div>

        {/* Right: Structured Discovery, Budget Rules & Encrypted Key Vault */}
        <form onSubmit={handleProvision} className="xl:col-span-7 space-y-6">
          {/* Section 1: Company & Brand Discovery */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                1. Company &amp; Brand Discovery
              </h3>
              <p className="text-xs text-slate-500">
                Configures business-model logic, geographic radius, catalog, and brand kit.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Company / Store Name</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Parent / Holding Group</label>
                <input
                  type="text"
                  required
                  value={parentCompany}
                  onChange={(e) => setParentCompany(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
                />
              </div>
            </div>

            {/* Business Model Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Business Type / Model</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['B2B_SAAS', 'ECOMMERCE_ETSY', 'ECOMMERCE_SHOPIFY', 'LOCAL_SERVICE'] as const).map(
                  (bm) => (
                    <button
                      key={bm}
                      type="button"
                      onClick={() => setBusinessModel(bm)}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        businessModel === bm
                          ? 'border-blue-700 bg-blue-50/70 text-slate-900'
                          : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold">{BUSINESS_MODEL_META[bm].shortLabel}</div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">{bm}</div>
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Headquarters (City, State/Region)
                </label>
                <input
                  type="text"
                  required
                  value={headquarters}
                  onChange={(e) => setHeadquarters(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Geo Service Radius (mi)
                </label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={serviceRadiusMiles}
                  onChange={(e) => setServiceRadiusMiles(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono tabular-nums text-slate-900 focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Products / Catalog</label>
              <textarea
                rows={2}
                value={productsCatalog}
                onChange={(e) => setProductsCatalog(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Ideal Customer Profile (ICP)</label>
                <textarea
                  rows={2}
                  value={icpSummary}
                  onChange={(e) => setIcpSummary(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Brand Voice &amp; Tone</label>
                <textarea
                  rows={2}
                  value={brandVoiceSummary}
                  onChange={(e) => setBrandVoiceSummary(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white"
                />
              </div>
            </div>

            {/* Brand Kit Palette */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="flex items-center gap-3 border border-slate-200 rounded-lg p-2.5 bg-slate-50">
                <input
                  type="color"
                  value={brandPrimaryColor}
                  onChange={(e) => setBrandPrimaryColor(e.target.value)}
                  className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  aria-label="Primary Brand Color"
                />
                <div className="text-xs">
                  <div className="font-medium text-slate-800">Primary Brand Kit Color</div>
                  <div className="font-mono text-slate-500">{brandPrimaryColor}</div>
                </div>
              </div>
              <div className="flex items-center gap-3 border border-slate-200 rounded-lg p-2.5 bg-slate-50">
                <input
                  type="color"
                  value={brandAccentColor}
                  onChange={(e) => setBrandAccentColor(e.target.value)}
                  className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                  aria-label="Accent Brand Color"
                />
                <div className="text-xs">
                  <div className="font-medium text-slate-800">Accent Brand Kit Color</div>
                  <div className="font-mono text-slate-500">{brandAccentColor}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Client-Isolated Budget & Paid-Ad Rules */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                2. Client-Isolated Budget &amp; Paid-Ad Rules
              </h3>
              <p className="text-xs text-slate-500">
                Hard spend ceilings and mandatory Human-in-the-Loop (HITL) approval gates.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Monthly Cap ($)</label>
                <input
                  type="number"
                  min={0}
                  value={monthlyBudgetCap}
                  onChange={(e) => setMonthlyBudgetCap(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono tabular-nums text-slate-900"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Daily Ad Limit ($)</label>
                <input
                  type="number"
                  min={0}
                  value={dailyAdSpendLimit}
                  onChange={(e) => setDailyAdSpendLimit(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono tabular-nums text-slate-900"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Target ROAS (x)</label>
                <input
                  type="number"
                  step="0.05"
                  min={0.5}
                  value={targetRoas}
                  onChange={(e) => setTargetRoas(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono tabular-nums text-slate-900"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Max CPA ($)</label>
                <input
                  type="number"
                  min={1}
                  value={maxCpa}
                  onChange={(e) => setMaxCpa(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono tabular-nums text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
              <label className="flex items-center gap-2 border border-slate-200 rounded-lg p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hitlGatePaidAds}
                  onChange={(e) => setHitlGatePaidAds(e.target.checked)}
                />
                <span className="text-slate-700">HITL Gate Paid-Ad Scaling</span>
              </label>
              <label className="flex items-center gap-2 border border-slate-200 rounded-lg p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hitlGateLocalMedia}
                  onChange={(e) => setHitlGateLocalMedia(e.target.checked)}
                />
                <span className="text-slate-700">HITL Gate Local Press / TV</span>
              </label>
              <label className="flex items-center gap-2 border border-slate-200 rounded-lg p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hitlGateDiscounts}
                  onChange={(e) => setHitlGateDiscounts(e.target.checked)}
                />
                <span className="text-slate-700">HITL Gate Promo Discounts</span>
              </label>
            </div>
          </div>

          {/* Section 3: Encrypted Channel API Key Vaulting */}
          {mode === 'create_new' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
                    <Lock className="w-4 h-4 text-emerald-700" />
                    <span>3. Encrypted Channel Key Vault (AES-256-GCM)</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Vault third-party ad &amp; store credentials (Meta, Google Ads, Etsy, Shopify). Keys are encrypted server-side before storage.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-3 space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Channel</label>
                  <select
                    value={vaultProvider}
                    onChange={(e) => setVaultProvider(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
                  >
                    <option value="Meta Ads">Meta Ads</option>
                    <option value="Google Ads">Google Ads</option>
                    <option value="Etsy Open API">Etsy Open API</option>
                    <option value="Shopify Admin">Shopify Admin</option>
                    <option value="TikTok Business">TikTok Business</option>
                    <option value="Resend / Email">Resend / Email</option>
                  </select>
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Label</label>
                  <input
                    type="text"
                    value={vaultLabel}
                    onChange={(e) => setVaultLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
                  />
                </div>
                <div className="sm:col-span-4 space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Channel Token</label>
                  <input
                    type="password"
                    value={vaultSecretInput}
                    onChange={(e) => setVaultSecretInput(e.target.value)}
                    placeholder="Paste channel integration token..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    disabled={vaultBusy}
                    onClick={handleEncryptAndStageKey}
                    className="w-full py-2 px-3 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{vaultBusy ? '...' : 'Encrypt'}</span>
                  </button>
                </div>
              </div>

              {vaultError && <div className="text-xs text-red-700">{vaultError}</div>}

              {vaultedKeys.length > 0 && (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {vaultedKeys.map((vk, idx) => (
                    <div
                      key={idx}
                      className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
                        <span className="font-semibold text-slate-900">{vk.provider}</span>
                        <span className="text-slate-500">· {vk.label}</span>
                      </div>
                      <span className="font-mono text-slate-600">
                        {vk.maskedPreview} ({vk.algorithm})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={provisioning}
              className="px-6 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {provisioning
                ? 'Provisioning Client Workspace...'
                : mode === 'create_new'
                ? 'Provision Isolated Client Workspace'
                : 'Save Discovery & Budget Rules'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
