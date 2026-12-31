"use client";

import { useState } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { ensureExternalUrl } from '@/lib/url';
import { ConditionItem } from './ConditionRow';
import { getDefaultValueForType } from './TargetingSignalPresets';
import RuleWorkspaceModal from './RuleWorkspaceModal';
import type { TrafficIntegrationMode } from '@/lib/integration-modes';

interface CreateRuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  linkId: string;
  integrationMode?: TrafficIntegrationMode | null;
  onSuccess: (newRule: any) => void;
}

export default function CreateRuleModal({ isOpen, onClose, linkId, integrationMode, onSuccess }: CreateRuleModalProps) {
  const [name, setName] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [targetSourceMode, setTargetSourceMode] = useState<'url' | 'local_file' | 'hosted_html'>('url');
  const [targetLocalPath, setTargetLocalPath] = useState('offer.html');
  const [targetHtml, setTargetHtml] = useState('');
  const [splitGroup, setSplitGroup] = useState('');
  const [actionType, setActionType] = useState('redirect_302');
  const [weight, setWeight] = useState(100);
  const [conditions, setConditions] = useState<ConditionItem[]>([
    { type: 'geo_country', operator: 'equals', value: 'US' }
  ]);
  const [loading, setLoading] = useState(false);

  const handleRemoveCondition = (index: number) => {
    setConditions(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateCondition = (index: number, field: keyof ConditionItem, val: string) => {
    setConditions(prev => {
      const copy = [...prev];
      if (field === 'type') {
        copy[index] = {
          ...copy[index],
          type: val,
          value: getDefaultValueForType(val),
          key: (val === 'header' || val === 'query_param' || val === 'custom_utm') ? (copy[index].key || '') : undefined
        };
      } else {
        copy[index] = { ...copy[index], [field]: val };
      }
      return copy;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Rule name is required');
      return;
    }
    if (targetSourceMode === 'url' && !destinationUrl.trim()) {
      toast.error('Destination Target URL is required');
      return;
    }
    if (targetSourceMode === 'local_file' && !targetLocalPath.trim()) {
      toast.error('Local file path (e.g. offer.html) is required');
      return;
    }
    if (targetSourceMode === 'hosted_html' && !targetHtml.trim()) {
      toast.error('Hosted HTML content is required');
      return;
    }

    try {
      setLoading(true);
      const cleanDestination =
        targetSourceMode === 'url'
          ? ensureExternalUrl(destinationUrl)
          : (destinationUrl.trim() ? ensureExternalUrl(destinationUrl) : 'https://target-page.internal');
      const res = await api.post(`/api/v1/traffic-director/links/${linkId}/rules`, {
        name,
        destinationUrl: cleanDestination,
        actionType,
        targetSourceMode,
        targetLocalPath: targetSourceMode === 'local_file' ? targetLocalPath.trim() : null,
        targetHtml: targetSourceMode === 'hosted_html' ? targetHtml : null,
        splitGroup: splitGroup.trim() || null,
        weight: Number(weight),
        conditions
      });

      toast.success('Routing Rule added!');
      onSuccess(res.data.data.rule);
      onClose();
      setName('');
      setDestinationUrl('');
      setTargetSourceMode('url');
      setTargetLocalPath('offer.html');
      setTargetHtml('');
      setSplitGroup('');
      setActionType('redirect_302');
      setWeight(100);
      setConditions([{ type: 'geo_country', operator: 'equals', value: 'US' }]);
    } catch (error: any) {
      console.error('Failed to create rule:', error);
      toast.error(error.response?.data?.error || error.message || 'Failed to create rule');
    } finally {
      setLoading(false);
    }
  };

  return (
    <RuleWorkspaceModal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Dynamic Routing Rule"
      description="Match visitor criteria to route traffic to specific landing endpoints"
      submitLabel="Save Rule"
      loading={loading}
      onSubmit={handleSubmit}
      showTemplates
      integrationMode={integrationMode}
      name={name}
      setName={setName}
      actionType={actionType}
      setActionType={setActionType}
      targetSourceMode={targetSourceMode}
      setTargetSourceMode={setTargetSourceMode}
      destinationUrl={destinationUrl}
      setDestinationUrl={setDestinationUrl}
      targetLocalPath={targetLocalPath}
      setTargetLocalPath={setTargetLocalPath}
      targetHtml={targetHtml}
      setTargetHtml={setTargetHtml}
      splitGroup={splitGroup}
      setSplitGroup={setSplitGroup}
      weight={weight}
      setWeight={setWeight}
      conditions={conditions}
      setConditions={setConditions}
      onUpdateCondition={handleUpdateCondition}
      onRemoveCondition={handleRemoveCondition}
    />
  );
}
