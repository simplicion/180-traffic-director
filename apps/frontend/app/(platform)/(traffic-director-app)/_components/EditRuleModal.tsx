"use client";

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { ensureExternalUrl } from '@/lib/url';
import { ConditionItem } from './ConditionRow';
import { getDefaultValueForType } from './TargetingSignalPresets';
import RuleWorkspaceModal from './RuleWorkspaceModal';
import type { TrafficIntegrationMode } from '@/lib/integration-modes';

interface EditRuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  linkId: string;
  rule: any;
  integrationMode?: TrafficIntegrationMode | null;
  onSuccess: (updatedRule: any) => void;
}

export default function EditRuleModal({ isOpen, onClose, linkId, rule, integrationMode, onSuccess }: EditRuleModalProps) {
  const [name, setName] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [targetSourceMode, setTargetSourceMode] = useState<'url' | 'local_file' | 'hosted_html'>('url');
  const [targetLocalPath, setTargetLocalPath] = useState('offer.html');
  const [targetHtml, setTargetHtml] = useState('');
  const [splitGroup, setSplitGroup] = useState('');
  const [actionType, setActionType] = useState('redirect_302');
  const [weight, setWeight] = useState(100);
  const [conditions, setConditions] = useState<ConditionItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (rule) {
      setName(rule.name || '');
      setDestinationUrl(rule.destinationUrl || '');
      setTargetSourceMode((rule.targetSourceMode as any) || 'url');
      setTargetLocalPath(rule.targetLocalPath || 'offer.html');
      setTargetHtml(rule.targetHtml || '');
      setSplitGroup(rule.splitGroup || '');
      setActionType(rule.actionType || 'redirect_302');
      setWeight(rule.weight !== undefined ? rule.weight : 100);

      let parsedConditions: ConditionItem[] = [];
      if (typeof rule.conditions === 'string') {
        try {
          parsedConditions = JSON.parse(rule.conditions);
        } catch {
          parsedConditions = [];
        }
      } else if (Array.isArray(rule.conditions)) {
        parsedConditions = rule.conditions;
      }

      setConditions(parsedConditions.length > 0 ? parsedConditions : [
        { type: 'geo_country', operator: 'equals', value: 'US' }
      ]);
    }
  }, [rule]);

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
      toast.error('Local file path is required');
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
      const res = await api.put(`/api/v1/traffic-director/rules/${rule.id}`, {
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

      toast.success('Routing Rule updated!');
      onSuccess(res.data.data.rule);
      onClose();
    } catch (error: any) {
      console.error('Failed to update rule:', error);
      toast.error(error.response?.data?.error || error.message || 'Failed to update rule');
    } finally {
      setLoading(false);
    }
  };

  return (
    <RuleWorkspaceModal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Dynamic Routing Rule"
      description="Update visitor matching conditions and destination landing endpoint"
      submitLabel="Update Rule"
      loading={loading}
      onSubmit={handleSubmit}
      showTemplates={false}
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
