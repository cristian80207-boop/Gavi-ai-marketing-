import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, Plus, Save, ShieldCheck } from 'lucide-react';
import { authorizedPost } from '../lib/apiClient';
import type { VaultedApiKeyDoc, WorkspaceDoc } from '../types/marketing';

interface BudgetAndVaultViewProps {
  workspace: WorkspaceDoc | null;
  vaultKeys: VaultedApiKeyDoc[];
  onSaveBudgetRules: (rules: {
    monthlyBudgetCap: number;
    dailyAdSpendLimit: number;
    targetRoas: number;
    maxCpa: number;
    hitlGatePaidAds: boolean;
    hitlGateLocalMedia: boolean;
    hitlGateDiscounts: boolean;
  }) => Promise<void>;
  onCreateVaultKey: (encrypted: {
    provider: string;
    label: string;
    maskedPreview: string;
    ciphertext: string;
    iv: string;
    authTag: string;
    algorithm: 'AES-256-GCM';
  }) => Promise<void>;
  onRevokeVaultKey: (keyId: string) => Promise<void>;
}

export const BudgetAndVaultView: React.FC<BudgetAndVaultViewProps> = ({
  workspace,
  vaultKeys,
  onSaveBudgetRules,
  onCreateVaultKey,
  onRevokeVaultKey,
}) => {
  const [monthlyBudgetCap, setMonthlyBudgetCap] = useState(
    String(workspace?.monthlyBudgetCap ?? 15000)
  );
  const [dailyAdSpendLimit, setDailyAdSpendLimit] = useState(
    String(workspace?.dailyAdSpendLimit ?? 500)
  );
  const [targetRoas, setTargetRoas] = useState(String(workspace?.targetRoas ?? 4.35));
  const [maxCpa, setMaxCpa] = useState(String(workspace?.maxCpa ?? 180));
  const [hitlGatePaidAds, setHitlGatePaidAds] = useState(workspace?.hitlGatePaidAds ?? true);
  const [hitlGateLocalMedia, setHitlGateLocalMedia] = useState(
    workspace?.hitlGateLocalMedia ?? true
  );
  const [hitlGateDiscounts, setHitlGateDiscounts] = useState(workspace?.hitlGateDiscounts ?? true);
  const [savingRules, setSavingRules] = useState(false);

  const [provider, setProvider] = useState('Meta Ads');
  const [label, setLabel] = useState('');
  const [secretToken, setSecretToken] = useState('');
  const [encrypting, setEncrypting] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);

  useEffect(() => {
    if (workspace) {
      setMonthlyBudgetCap(String(workspace.monthlyBudgetCap ?? 15000));
      setDailyAdSpendLimit(String(workspace.dailyAdSpendLimit ?? 500));
      setTargetRoas(String(workspace.targetRoas ?? 4.35));
      setMaxCpa(String(workspace.maxCpa ?? 180));
      setHitlGatePaidAds(workspace.hitlGatePaidAds ?? true);
      setHitlGateLocalMedia(workspace.hitlGateLocalMedia ?? true);
      setHitlGateDiscounts(workspace.hitlGateDiscounts ?? true);
    }
  }, [workspace]);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    try {
      await onSaveBudgetRules({
        monthlyBudgetCap: Number(monthlyBudgetCap) || 15000,
        dailyAdSpendLimit: Number(dailyAdSpendLimit) || 500,
        targetRoas: Number(targetRoas) || 4.35,
        maxCpa: Number(maxCpa) || 180,
        hitlGatePaidAds,
        hitlGateLocalMedia,
        hitlGateDiscounts,
      });
    } finally {
      setSavingRules(false);
    }
  };

  const handleAddKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setVaultError(null);
    if (!label.trim() || !secretToken.trim()) {
      setVaultError('Provide a descriptive label and integration credential.');
      return;
    }
    setEncrypting(true);
    try {
      const encrypted = await authorizedPost<{
        provider: string;
        label: string;
        maskedPreview: string;
        ciphertext: string;
        iv: string;
        authTag: string;
        algorithm: 'AES-256-GCM';
      }>('/api/vault/encrypt', {
        provider,
        label: label.trim(),
        apiKey: secretToken.trim(),
      });
      await onCreateVaultKey(encrypted);
      setLabel('');
      setSecretToken('');
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : 'Failed to encrypt credential.');
    } finally {
      setEncrypting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Client-Isolated Budget Rules &amp; Encrypted Key Vault
        </h2>
        <p className="text-sm text-slate-600">
          Strictly scoped to <span className="font-semibold">{workspace?.companyName}</span>. Paid spend rules and encrypted channel tokens never cross client tenant boundaries.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Paid-Ad Rules */}
        <form
          onSubmit={handleSaveRules}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <ShieldCheck className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Paid-Ad Spend &amp; HITL Gate Policy
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-4">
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
              <label className="block text-xs font-medium text-slate-700">Target ROAS Floor (x)</label>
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

          <div className="space-y-2.5 text-xs">
            <label className="flex items-center justify-between border border-slate-200 rounded-lg p-3 cursor-pointer">
              <span className="font-medium text-slate-800">Mandatory HITL Gate on Paid Budget Scaling</span>
              <input
                type="checkbox"
                checked={hitlGatePaidAds}
                onChange={(e) => setHitlGatePaidAds(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between border border-slate-200 rounded-lg p-3 cursor-pointer">
              <span className="font-medium text-slate-800">Mandatory HITL Gate on Local Newspaper / TV Pitches</span>
              <input
                type="checkbox"
                checked={hitlGateLocalMedia}
                onChange={(e) => setHitlGateLocalMedia(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between border border-slate-200 rounded-lg p-3 cursor-pointer">
              <span className="font-medium text-slate-800">Mandatory HITL Gate on Promotional Discounts</span>
              <input
                type="checkbox"
                checked={hitlGateDiscounts}
                onChange={(e) => setHitlGateDiscounts(e.target.checked)}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={savingRules}
            className="w-full py-2.5 px-4 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingRules ? 'Saving Policy...' : 'Save Client Budget Rules'}</span>
          </button>
        </form>

        {/* Encrypted Key Vault */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Encrypted Integration Key Vault
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-500">AES-256-GCM Server Vault</span>
          </div>

          <form onSubmit={handleAddKey} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3 space-y-1">
              <label className="block text-xs font-medium text-slate-700">Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
              >
                <option value="Meta Ads">Meta Ads</option>
                <option value="Google Ads">Google Ads</option>
                <option value="Etsy Open API">Etsy Open API</option>
                <option value="Shopify Admin">Shopify Admin</option>
                <option value="TikTok Business">TikTok Business</option>
                <option value="Resend / Email">Resend / Email</option>
                <option value="PR Wire">PR Wire</option>
              </select>
            </div>
            <div className="sm:col-span-4 space-y-1">
              <label className="block text-xs font-medium text-slate-700">Credential Label</label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Production Ad Token"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div className="sm:col-span-3 space-y-1">
              <label className="block text-xs font-medium text-slate-700">Secret Key</label>
              <input
                type="password"
                required
                value={secretToken}
                onChange={(e) => setSecretToken(e.target.value)}
                placeholder="Token..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={encrypting}
                className="w-full py-2 px-3 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{encrypting ? '...' : 'Vault'}</span>
              </button>
            </div>
          </form>

          {vaultError && <div className="text-xs text-red-700">{vaultError}</div>}

          {vaultKeys.length === 0 ? (
            <div className="border border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
              No external channel keys vaulted for this client workspace yet. Plaintext secrets are encrypted on the server before Firestore persistence.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {vaultKeys.map((vk) => (
                <div
                  key={vk.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 font-semibold text-slate-900">
                      <KeyRound className="w-3.5 h-3.5 text-emerald-700" />
                      <span>{vk.provider}</span>
                      <span className="font-normal text-slate-500">· {vk.label}</span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      Preview: {vk.maskedPreview} · {vk.algorithm} · IV {vk.iv.slice(0, 8)}...
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`font-medium capitalize ${
                        vk.status === 'active' ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {vk.status}
                    </span>
                    {vk.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => onRevokeVaultKey(vk.id)}
                        className="px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 cursor-pointer"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
