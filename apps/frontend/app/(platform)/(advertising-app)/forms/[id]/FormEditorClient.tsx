"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter, usePathname } from 'next/navigation';
import { 
  ArrowLeft, Save, Plus, Trash2, Send,
  ExternalLink, GripHorizontal, Copy, CheckCircle,
  Key, Webhook, Download, RefreshCw, Eye, TrendingUp,
  FileText, Palette, Sliders, Code, Search, X, Check,
  Sparkles, ShieldCheck, HelpCircle, ArrowUpRight,
  Zap, UserCheck, DollarSign, Layers, Tag, ChevronDown,
  Image as ImageIcon, Type, AlignLeft, ToggleLeft,
  ChevronLeft, ChevronRight, Lock, Star, Info
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getApiBase, getAuthToken } from '@/lib/api';
import CustomSelect from '@/components/ui/CustomSelect';
import { ConfirmModal, LogoLoader } from "@workspace/ui";
import { LeadSubmissionsManager } from './_components/LeadSubmissionsManager';
import CountryPhoneInput from '@/components/ui/CountryPhoneInput';

type FieldType = 
  | 'TEXT' 
  | 'TEXTAREA' 
  | 'EMAIL' 
  | 'PHONE' 
  | 'NUMBER' 
  | 'DATE' 
  | 'DATETIME' 
  | 'SELECT' 
  | 'RADIO' 
  | 'CHECKBOX' 
  | 'RATING' 
  | 'FILE_UPLOAD' 
  | 'HEADING' 
  | 'PARAGRAPH' 
  | 'DIVIDER';

interface FormPage {
  id: string; // e.g. "page_1", "page_2"
  title: string; // e.g. "Step 1: Basic Information"
  description?: string; // e.g. "Tell us about yourself"
  order: number; // 0, 1, 2...
}

interface FormField {
  id?: string;
  name: string;
  label: string;
  type: FieldType;
  required: boolean;
  placeholder?: string;
  description?: string;
  options?: any;
  order: number;
  mapping?: string;
  pageId?: string;
}

interface SalesSettings {
  isSalesActivity?: boolean;
  targetStage?: string;
  defaultDealValue?: number;
  assignedSalesRepId?: string;
  autoCreateActivity?: boolean;
}

interface FormSettings {
  buttonColor?: string;
  buttonTextColor?: string;
  submitButtonText?: string;
  backgroundColor?: string;
  backgroundType?: 'default' | 'color' | 'image';
  backgroundImage?: string;
  headerImage?: string;
  footerImage?: string;
  footerText?: string;
  redirectUrl?: string;
  pixelEventName?: string;
  webhookUrl?: string;
  notificationEmails?: string[];
  successMessage?: string;
  showCompanyLogo?: boolean;
  salesSettings?: SalesSettings;
  isSalesActivity?: boolean;
  allowedDomains?: string[];
  honeypotField?: string;
  isHeadless?: boolean;
  pages?: FormPage[];
  disallowDuplicateSubmissions?: boolean;
  metaCapi?: {
    enabled?: boolean;
    pixelId?: string;
    accessToken?: string;
    clearAccessToken?: boolean;
    accessTokenMasked?: string;
    hasAccessToken?: boolean;
    eventName?: string;
    currency?: string;
    defaultValue?: number;
    valueField?: string;
    orderIdField?: string;
    testEventCode?: string;
    defaultCountry?: string;
    defaultPhoneCountryCode?: string;
  };
}

const PRESET_COLORS = [
  '#4f46e5', '#059669', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#18181b',
];

const LEAD_PIPELINE_STAGES = [
  { value: 'Lead', label: 'New Leads (Default)' },
  { value: 'Contacted', label: 'Contacted' },
  { value: 'Qualified', label: 'Qualified' },
  { value: 'Demo', label: 'Demo / Meeting' },
  { value: 'Proposal', label: 'Proposal' },
  { value: 'Negotiation', label: 'Negotiating' },
  { value: 'ClosedWon', label: 'Won (Closed Won)' },
  { value: 'ClosedLost', label: 'Lost (Closed Lost)' }
];

const FIELD_TYPE_OPTIONS: { value: FieldType; label: string }[] = [
  { value: 'TEXT', label: 'Short Text' },
  { value: 'TEXTAREA', label: 'Long Text' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'PHONE', label: 'Phone' },
  { value: 'NUMBER', label: 'Number' },
  { value: 'DATE', label: 'Date' },
  { value: 'SELECT', label: 'Dropdown' },
  { value: 'RADIO', label: 'Radio' },
  { value: 'CHECKBOX', label: 'Checkbox' },
  { value: 'RATING', label: 'Rating' },
  { value: 'FILE_UPLOAD', label: 'File Upload' },
  { value: 'HEADING', label: 'Heading' },
  { value: 'DIVIDER', label: 'Divider' },
  { value: 'PARAGRAPH', label: 'Paragraph' },
];

export default function FormEditorClient() {
  const params = useParams();
  const pathname = usePathname();
  const resolveFormId = () => {
    if (pathname) {
      const match = pathname.match(/\/forms\/([^\/\?#]+)/);
      if (match && match[1] && match[1] !== 'default') return match[1];
    }
    if (typeof window !== 'undefined') {
      const match = window.location.pathname.match(/\/forms\/([^\/\?#]+)/);
      if (match && match[1] && match[1] !== 'default') return match[1];
    }
    const pId = params?.id as string;
    if (pId && pId !== 'default') return pId;
    return '';
  };
  const [formId, setFormId] = useState<string>(resolveFormId);
  useEffect(() => {
    const resolved = resolveFormId();
    if (resolved && resolved !== formId) setFormId(resolved);
  }, [params?.id, pathname]);
  const router = useRouter();
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isRegeneratingKey, setIsRegeneratingKey] = useState(false);
  const [showRegenerateConfirm, setShowRegenerateConfirm] = useState(false);
  const [isRotatingPaymentSecret, setIsRotatingPaymentSecret] = useState(false);
  const [showPaymentSecretConfirm, setShowPaymentSecretConfirm] = useState(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'integrations' | 'submissions'>('editor');
  const [showDesignPanel, setShowDesignPanel] = useState<boolean>(true);
  const [hoveredFieldIndex, setHoveredFieldIndex] = useState<number | null>(null);

  // Inline editor state
  const [activeFieldIndex, setActiveFieldIndex] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [editingDescription, setEditingDescription] = useState(false);
  
  // Drag and Drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Multi-Page / Step State (Google Forms Style)
  const [pages, setPages] = useState<FormPage[]>([
    { id: 'page_1', title: 'Page 1', description: '', order: 0 }
  ]);
  const [activePageId, setActivePageId] = useState<string>('page_1');

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(false);
  const [slug, setSlug] = useState('');
  const [formType, setFormType] = useState<'GENERAL_SURVEY' | 'SALES_ACTIVITY' | 'HEADLESS_ENDPOINT'>('GENERAL_SURVEY');
  const [formCode, setFormCode] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [hasPaymentWebhookSecret, setHasPaymentWebhookSecret] = useState(false);
  const [paymentWebhookSecret, setPaymentWebhookSecret] = useState('');
  const [viewsCount, setViewsCount] = useState(0);
  const [conversionRate, setConversionRate] = useState(0);
  const [fields, setFields] = useState<FormField[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [settings, setSettings] = useState<FormSettings>({
    buttonColor: '#4f46e5',
    buttonTextColor: '#ffffff',
    submitButtonText: 'Submit Form',
    backgroundType: 'default',
    backgroundColor: '#f8fafc',
    backgroundImage: '',
    redirectUrl: '',
    pixelEventName: 'Lead',
    successMessage: 'Thank you! Your submission has been received.',
    headerImage: '',
    footerImage: '',
    footerText: '',
    webhookUrl: '',
    disallowDuplicateSubmissions: false,
    allowedDomains: [],
    honeypotField: '_gotcha',
    salesSettings: {
      isSalesActivity: false,
      targetStage: 'Lead',
      defaultDealValue: 0,
      autoCreateActivity: true
    },
    metaCapi: {
      enabled: false,
      pixelId: '',
      accessToken: '',
      eventName: 'Lead',
      currency: 'INR',
      defaultValue: undefined,
      valueField: '',
      orderIdField: '',
      testEventCode: '',
      defaultCountry: 'IN',
      defaultPhoneCountryCode: '91',
      hasAccessToken: false,
      accessTokenMasked: '',
    }
  });

  // Meta CAPI Diagnostic State
  const [isTestingCapi, setIsTestingCapi] = useState(false);
  const [capiTestResult, setCapiTestResult] = useState<{
    success: boolean;
    httpStatus?: number;
    eventsReceived?: number;
    fbtraceId?: string;
    eventId?: string;
    latencyMs?: number;
    error?: string;
    usedTestEventCode?: boolean;
    hashedKeysSent?: string[];
  } | null>(null);

  // Headless Endpoint State
  const [headlessSnippetTab, setHeadlessSnippetTab] = useState<'html' | 'react' | 'webflow' | 'curl' | 'python'>('html');
  const [domainInput, setDomainInput] = useState('');
  const [testPayloadName, setTestPayloadName] = useState('Sarah Connor');
  const [testPayloadEmail, setTestPayloadEmail] = useState('sarah@cyberdyne.io');
  const [testPayloadPhone, setTestPayloadPhone] = useState('+1 (555) 321-9988');
  const [testPayloadCompany, setTestPayloadCompany] = useState('Cyberdyne Systems');
  const [testPayloadBudget, setTestPayloadBudget] = useState('10000');
  const [isSendingTest, setIsSendingTest] = useState(false);
  
  // Submissions State
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);
  const [codeLang, setCodeLang] = useState<'curl' | 'javascript' | 'python'>('curl');
  
  // Submissions Selection & Delete State
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
  const [deletingSubmissions, setDeletingSubmissions] = useState(false);
  const [confirmDeleteModal, setConfirmDeleteModal] = useState<{
    open: boolean;
    title: string;
    description: string;
    idsToDelete: string[];
  }>({ open: false, title: '', description: '', idsToDelete: [] });

  // Auto-save State & Refs
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved' | 'error'>('saved');
  const lastSavedStateRef = useRef<string>('');
  const autoSaveTimeoutRef = useRef<any>(null);
  const maxWaitTimeoutRef = useRef<any>(null);
  const inFlightSaveRef = useRef<boolean>(false);
  const pendingSaveRef = useRef<boolean>(false);
  const isInitialLoadRef = useRef<boolean>(true);

  // Refs
  const titleRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);
  const headerFileRef = useRef<HTMLInputElement>(null);
  const footerFileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);

  // Multi-Page Management Helpers
  const addPage = () => {
    const newPageId = `page_${Date.now()}`;
    const newPageNumber = pages.length + 1;
    const newPage: FormPage = {
      id: newPageId,
      title: `Page ${newPageNumber}`,
      description: '',
      order: pages.length
    };
    const updatedPages = [...pages, newPage];
    setPages(updatedPages);
    setActivePageId(newPageId);
    toast.success(`Page ${newPageNumber} added!`);
  };

  const removePage = (pageIdToRemove: string) => {
    if (pages.length <= 1) {
      toast.error('A form must have at least one page');
      return;
    }
    const updatedPages = pages.filter(p => p.id !== pageIdToRemove).map((p, idx) => ({ ...p, order: idx }));
    const remainingFirstPageId = updatedPages[0].id;
    // Safely re-assign any orphaned fields from deleted page to first page
    setFields(prev => prev.map(f => ((f.pageId || 'page_1') === pageIdToRemove ? { ...f, pageId: remainingFirstPageId } : f)));
    setPages(updatedPages);
    if (activePageId === pageIdToRemove) {
      setActivePageId(remainingFirstPageId);
    }
    toast.success('Page section deleted (questions preserved)');
  };

  const updatePage = (pageId: string, key: keyof FormPage, val: any) => {
    setPages(prev => prev.map(p => (p.id === pageId ? { ...p, [key]: val } : p)));
  };

  const movePage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= pages.length) return;
    const updated = [...pages];
    const [moved] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, moved);
    setPages(updated.map((p, idx) => ({ ...p, order: idx })));
  };

  const isSalesActivityActive = (formType === 'HEADLESS_ENDPOINT' || settings.isHeadless)
    ? (settings.isSalesActivity !== false && settings.salesSettings?.isSalesActivity !== false)
    : (formType === 'SALES_ACTIVITY' || settings.isSalesActivity === true || settings.salesSettings?.isSalesActivity === true);

  const isMandatoryLeadField = (field: FormField) => {
    if (!isSalesActivityActive) return false;
    const mapping = (field.mapping || '').toLowerCase();
    const label = (field.label || '').toLowerCase().trim();
    const type = field.type;

    // Full Name / Client Name is always mandatory
    if (mapping === 'name' || /^(full\s*name|name|client\s*name)$/i.test(label)) {
      return true;
    }

    const hasPhoneField = fields.some(f => (f.mapping || '').toLowerCase() === 'phone' || f.type === 'PHONE' || /^(phone|phone\s*number|mobile)$/i.test((f.label || '').trim()));
    const isPhone = mapping === 'phone' || type === 'PHONE' || /^(phone|phone\s*number|mobile)$/i.test(label);
    const isEmail = mapping === 'email' || type === 'EMAIL' || /^(email|email\s*address|work\s*email)$/i.test(label);

    // Phone is the default mandatory contact field
    if (isPhone) return true;

    // If form has no Phone field, Email becomes mandatory
    if (isEmail && !hasPhoneField) return true;

    return false;
  };

  const handleToggleSalesActivity = (checked: boolean) => {
    const isHeadlessMode = formType === 'HEADLESS_ENDPOINT' || settings.isHeadless;
    if (isHeadlessMode) {
      setSettings(prev => ({
        ...prev,
        isSalesActivity: checked,
        salesSettings: {
          ...(prev.salesSettings || {}),
          isSalesActivity: checked
        }
      }));
    } else {
      setFormType(checked ? 'SALES_ACTIVITY' : 'GENERAL_SURVEY');
      setSettings(prev => ({
        ...prev,
        isSalesActivity: checked,
        salesSettings: {
          ...(prev.salesSettings || {}),
          isSalesActivity: checked
        }
      }));
    }

    if (checked) {
      setFields(prev => {
        let updated = [...prev];
        const hasName = updated.some(f => (f.mapping || '').toLowerCase() === 'name' || (f.type === 'TEXT' && /^(full\s*name|name|client\s*name)$/i.test((f.label || '').trim())));
        const hasPhone = updated.some(f => (f.mapping || '').toLowerCase() === 'phone' || f.type === 'PHONE' || /^(phone|phone\s*number|mobile)$/i.test((f.label || '').trim()));

        const firstPageId = pages[0]?.id || 'page_1';

        if (!hasName) {
          updated.unshift({
            name: 'name',
            label: 'Full Name',
            type: 'TEXT',
            required: true,
            placeholder: 'Jane Doe',
            order: 0,
            mapping: 'name',
            pageId: firstPageId
          });
        }

        if (!hasPhone) {
          const nameIdx = updated.findIndex(f => (f.mapping || '').toLowerCase() === 'name' || /name/i.test(f.label || ''));
          const insertIdx = nameIdx >= 0 ? nameIdx + 1 : 0;
          updated.splice(insertIdx, 0, {
            name: 'phone',
            label: 'Phone Number',
            type: 'PHONE',
            required: true,
            placeholder: '+1 (555) 000-0000',
            order: insertIdx,
            mapping: 'phone',
            pageId: firstPageId
          });
        }

        return updated.map((f, idx) => {
          const isName = (f.mapping || '').toLowerCase() === 'name' || /^(full\s*name|name|client\s*name)$/i.test((f.label || '').trim());
          const isPhone = (f.mapping || '').toLowerCase() === 'phone' || f.type === 'PHONE' || /^(phone|phone\s*number|mobile)$/i.test((f.label || '').trim());
          return {
            ...f,
            order: idx,
            required: (isName || isPhone) ? true : f.required
          };
        });
      });

      toast.success('Lead Pipeline Engine enabled! Contact fields (Full Name, Phone Number) are configured.');
    } else {
      toast('Lead Pipeline sync disabled');
    }
  };

  const serializeFormState = (t: string, d: string, act: boolean, ft: any, fc: string, s: any, f: any[], pgs: FormPage[]) => {
    return JSON.stringify({
      title: t,
      description: d,
      isActive: act,
      formType: ft,
      formCode: fc,
      settings: {
        ...s,
        pages: pgs
      },
      fields: (f || []).map(item => ({
        id: item.id,
        name: item.name,
        label: item.label,
        type: item.type,
        required: item.required,
        placeholder: item.placeholder,
        description: item.description,
        order: item.order,
        mapping: item.mapping,
        options: item.options,
        pageId: item.pageId || 'page_1'
      }))
    });
  };

  useEffect(() => {
    if (!formId || formId === 'default') return;
    fetchForm();
    fetchUsers();
  }, [formId]);

  useEffect(() => {
    if (editingTitle && titleRef.current) titleRef.current.focus();
  }, [editingTitle]);

  useEffect(() => {
    if (editingDescription && descRef.current) descRef.current.focus();
  }, [editingDescription]);

  const fetchUsers = async () => {
    try {
      const res = await api.get('/api/users', { params: { limit: 100 } });
      setUsers(res.data?.users || res.data?.data?.users || []);
    } catch (e) {
      console.error('Failed to load users for sales rep assignment', e);
    }
  };

  const fetchForm = async (showLoader = true) => {
    if (!formId || formId === 'default') {
      if (showLoader) setIsLoading(false);
      return;
    }
    if (showLoader) setIsLoading(true);
    try {
      const response = await api.get(`/api/forms/${formId}`);
      const form = response.data?.data?.form;
      if (!form) {
        if (showLoader) setIsLoading(false);
        return;
      }
      setTitle(form.title);
      setDescription(form.description || '');
      setIsActive(form.isActive);
      setSlug(form.slug);
      const resolvedFormType = form.formType || (form.settings?.isHeadless ? 'HEADLESS_ENDPOINT' : (form.settings?.isSalesActivity ? 'SALES_ACTIVITY' : 'GENERAL_SURVEY'));
      setFormType(resolvedFormType);
      setFormCode(form.formCode || '');
      setApiKey(form.apiKey || '');
      setHasPaymentWebhookSecret(Boolean(form.hasPaymentWebhookSecret));
      setPaymentWebhookSecret('');
      setViewsCount(form.viewsCount || 0);
      setConversionRate(form.conversionRate || 0);

      // Load & Normalize Multi-Page Sections
      const loadedPages: FormPage[] = Array.isArray(form.settings?.pages) && form.settings.pages.length > 0
        ? form.settings.pages
        : [{ id: 'page_1', title: 'Page 1', description: '', order: 0 }];
      setPages(loadedPages);
      setActivePageId(loadedPages[0].id);

      const isSalesActiveOnLoad = (resolvedFormType === 'SALES_ACTIVITY') || form.settings?.isSalesActivity === true || form.settings?.salesSettings?.isSalesActivity === true;

      const mappedLoadedFields: FormField[] = (form.fields || []).map((field: any, idx: number) => {
        const mapping = (field.mapping || '').toLowerCase();
        const label = (field.label || '').toLowerCase().trim();
        const isMandatory = isSalesActiveOnLoad && (
          mapping === 'name' ||
          mapping === 'phone' ||
          mapping === 'email' ||
          field.type === 'PHONE' ||
          field.type === 'EMAIL' ||
          /^(full\s*name|name|client\s*name)$/i.test(label) ||
          /^(phone|phone\s*number|mobile)$/i.test(label) ||
          /^(email|email\s*address|work\s*email)$/i.test(label)
        );

        return {
          ...field,
          required: isMandatory ? true : Boolean(field.required),
          order: field.order !== undefined ? field.order : idx,
          pageId: field.pageId || (field.validation as any)?.pageId || (field.options as any)?.pageId || 'page_1'
        };
      });
      setFields(mappedLoadedFields);

      if (resolvedFormType === 'HEADLESS_ENDPOINT' || form.settings?.isHeadless) {
        setActiveTab(prev => (prev === 'integrations' ? 'editor' : prev));
      }
      
      const resolvedSettings: FormSettings = {
        ...(form.settings || {}),
        buttonColor: form.settings?.buttonColor || '#4f46e5',
        buttonTextColor: form.settings?.buttonTextColor || '#ffffff',
        submitButtonText: form.settings?.submitButtonText || 'Submit Form',
        backgroundType: form.settings?.backgroundType || 'default',
        backgroundColor: form.settings?.backgroundColor || '#f8fafc',
        backgroundImage: form.settings?.backgroundImage || '',
        redirectUrl: form.settings?.redirectUrl || '',
        pixelEventName: form.settings?.pixelEventName || 'Lead',
        successMessage: form.settings?.successMessage || 'Thank you! Your submission has been received.',
        headerImage: form.settings?.headerImage || '',
        footerImage: form.settings?.footerImage || '',
        footerText: form.settings?.footerText || '',
        webhookUrl: form.settings?.webhookUrl || '',
        notificationEmails: form.settings?.notificationEmails || [],
        disallowDuplicateSubmissions: Boolean(form.settings?.disallowDuplicateSubmissions),
        allowedDomains: form.settings?.allowedDomains || [],
        honeypotField: form.settings?.honeypotField || '_gotcha',
        pages: loadedPages,
        salesSettings: {
          ...(form.settings?.salesSettings || {}),
          isSalesActivity: resolvedFormType === 'SALES_ACTIVITY' || resolvedFormType === 'HEADLESS_ENDPOINT' || form.settings?.isSalesActivity || form.settings?.salesSettings?.isSalesActivity || false,
          targetStage: form.settings?.salesSettings?.targetStage || 'Lead',
          defaultDealValue: form.settings?.salesSettings?.defaultDealValue || 0,
          assignedSalesRepId: form.settings?.salesSettings?.assignedSalesRepId || '',
          autoCreateActivity: form.settings?.salesSettings?.autoCreateActivity !== false
        },
        metaCapi: {
          enabled: Boolean(form.settings?.metaCapi?.enabled),
          pixelId: form.settings?.metaCapi?.pixelId || '',
          accessToken: '',
          hasAccessToken: Boolean(form.settings?.metaCapi?.hasAccessToken),
          accessTokenMasked: form.settings?.metaCapi?.accessTokenMasked || '',
          eventName: form.settings?.metaCapi?.eventName || 'Lead',
          currency: form.settings?.metaCapi?.currency || 'INR',
          defaultValue: form.settings?.metaCapi?.defaultValue,
          valueField: form.settings?.metaCapi?.valueField || '',
          orderIdField: form.settings?.metaCapi?.orderIdField || '',
          testEventCode: form.settings?.metaCapi?.testEventCode || '',
          defaultCountry: form.settings?.metaCapi?.defaultCountry || 'IN',
          defaultPhoneCountryCode: form.settings?.metaCapi?.defaultPhoneCountryCode || '91',
        }
      };

      setSettings(resolvedSettings);
      
      const subResponse = await api.get(`/api/forms/${formId}/submissions`);
      setSubmissions(subResponse.data.data.submissions || []);

      const initialSnapshot = serializeFormState(
        form.title,
        form.description || '',
        form.isActive,
        resolvedFormType,
        form.formCode || '',
        resolvedSettings,
        mappedLoadedFields,
        loadedPages
      );
      lastSavedStateRef.current = initialSnapshot;
      setSaveStatus('saved');
      setTimeout(() => {
        isInitialLoadRef.current = false;
      }, 300);
    } catch (error: any) {
      if (!formId || formId === 'default') return;
      console.error('Failed to fetch form:', error);
      toast.error('Failed to load form details');
      router.push('/forms');
    } finally {
      if (showLoader) setIsLoading(false);
    }
  };

  const performAutoSave = async (customPayload?: any) => {
    if (isInitialLoadRef.current || !formId || formId === 'default' || isLoading) return;

    const isHeadlessMode = formType === 'HEADLESS_ENDPOINT' || settings.isHeadless;
    const isSalesMode = isHeadlessMode
      ? (settings.isSalesActivity !== false && settings.salesSettings?.isSalesActivity !== false)
      : (formType === 'SALES_ACTIVITY');

    const currentSnapshot = serializeFormState(title, description, isActive, formType, formCode, settings, fields, pages);

    if (currentSnapshot === lastSavedStateRef.current) {
      setSaveStatus('saved');
      return;
    }

    if (inFlightSaveRef.current) {
      pendingSaveRef.current = true;
      return;
    }

    try {
      inFlightSaveRef.current = true;
      setSaveStatus('saving');

      const payload = customPayload || {
        title,
        description,
        isActive,
        formType: isHeadlessMode ? 'HEADLESS_ENDPOINT' : formType,
        formCode,
        settings: {
          ...settings,
          isHeadless: isHeadlessMode,
          isSalesActivity: isSalesMode,
          pages,
          disallowDuplicateSubmissions: Boolean(settings.disallowDuplicateSubmissions),
          redirectUrl: settings.redirectUrl || '',
          pixelEventName: settings.pixelEventName || 'Lead',
          salesSettings: {
            ...(settings.salesSettings || {}),
            isSalesActivity: isSalesMode
          }
        },
        fields: fields.map((f, index) => {
          const autoKey = f.name || f.label.toLowerCase().replace(/[^a-z0-9]/g, '_') || `field_${index + 1}`;
          return { ...f, order: index, name: autoKey, mapping: f.mapping || autoKey, pageId: f.pageId || 'page_1' };
        })
      };

      const saveRes = await api.patch(`/api/forms/${formId}`, payload);
      const savedCapi = saveRes.data?.data?.form?.settings?.metaCapi;
      if (savedCapi && settings.metaCapi) {
        const submittedToken = payload.settings?.metaCapi?.accessToken || '';
        const nextSettings: FormSettings = {
          ...settings,
          metaCapi: {
            ...settings.metaCapi,
            hasAccessToken: Boolean(savedCapi.hasAccessToken),
            accessTokenMasked: savedCapi.accessTokenMasked || '',
            clearAccessToken: false,
            accessToken: settings.metaCapi.accessToken === submittedToken ? '' : settings.metaCapi.accessToken,
          },
        };
        lastSavedStateRef.current = serializeFormState(
          title,
          description,
          isActive,
          formType,
          formCode,
          nextSettings,
          fields,
          pages
        );
        setSettings(prev => ({
          ...prev,
          metaCapi: {
            ...(prev.metaCapi || {}),
            hasAccessToken: Boolean(savedCapi.hasAccessToken),
            accessTokenMasked: savedCapi.accessTokenMasked || '',
            clearAccessToken: false,
            accessToken: prev.metaCapi?.accessToken === submittedToken ? '' : prev.metaCapi?.accessToken,
          },
        }));
      } else {
        lastSavedStateRef.current = currentSnapshot;
      }
      setSaveStatus('saved');
    } catch (err) {
      console.error('Auto-save error:', err);
      setSaveStatus('error');
    } finally {
      inFlightSaveRef.current = false;
      if (pendingSaveRef.current) {
        pendingSaveRef.current = false;
        performAutoSave();
      }
    }
  };

  // Auto-save debounce effect (1200ms debounce, 4000ms max throttle ceiling)
  useEffect(() => {
    if (isInitialLoadRef.current || isLoading) return;

    const currentSnapshot = serializeFormState(title, description, isActive, formType, formCode, settings, fields, pages);
    if (currentSnapshot === lastSavedStateRef.current) {
      if (saveStatus === 'unsaved') setSaveStatus('saved');
      return;
    }

    setSaveStatus('unsaved');

    if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    autoSaveTimeoutRef.current = setTimeout(() => {
      if (maxWaitTimeoutRef.current) {
        clearTimeout(maxWaitTimeoutRef.current);
        maxWaitTimeoutRef.current = null;
      }
      performAutoSave();
    }, 1200);

    if (!maxWaitTimeoutRef.current) {
      maxWaitTimeoutRef.current = setTimeout(() => {
        maxWaitTimeoutRef.current = null;
        performAutoSave();
      }, 4000);
    }

    return () => {
      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    };
  }, [title, description, isActive, formType, formCode, settings, fields, pages]);

  // Keepalive emergency flush on tab close/unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isInitialLoadRef.current || isLoading || !formId) return;
      const currentSnapshot = serializeFormState(title, description, isActive, formType, formCode, settings, fields, pages);
      if (currentSnapshot !== lastSavedStateRef.current) {
        const isHeadlessMode = formType === 'HEADLESS_ENDPOINT' || settings.isHeadless;
        const isSalesMode = isHeadlessMode
          ? (settings.isSalesActivity !== false && settings.salesSettings?.isSalesActivity !== false)
          : (formType === 'SALES_ACTIVITY');
        const payload = {
          title,
          description,
          isActive,
          formType: isHeadlessMode ? 'HEADLESS_ENDPOINT' : formType,
          formCode,
          settings: {
            ...settings,
            isHeadless: isHeadlessMode,
            isSalesActivity: isSalesMode,
            pages,
            disallowDuplicateSubmissions: Boolean(settings.disallowDuplicateSubmissions),
            redirectUrl: settings.redirectUrl || '',
            pixelEventName: settings.pixelEventName || 'Lead',
            salesSettings: {
              ...(settings.salesSettings || {}),
              isSalesActivity: isSalesMode
            }
          },
          fields: fields.map((f, index) => {
            const autoKey = f.name || f.label.toLowerCase().replace(/[^a-z0-9]/g, '_') || `field_${index + 1}`;
            return { ...f, order: index, name: autoKey, mapping: f.mapping || autoKey, pageId: f.pageId || 'page_1' };
          })
        };
        try {
          const token = typeof window !== 'undefined' ? (localStorage.getItem('token') || localStorage.getItem('auth_token')) : null;
          const apiBase = getApiBase();
          fetch(`${apiBase}/api/forms/${formId}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
            body: JSON.stringify(payload),
            keepalive: true
          });
        } catch (_) {}
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [title, description, isActive, formType, formCode, settings, fields, pages, formId, isLoading]);

  const handleAddDomain = () => {
    if (!domainInput.trim()) return;
    const cleanDomain = domainInput.trim().toLowerCase();
    const current = settings.allowedDomains || [];
    if (!current.includes(cleanDomain)) {
      setSettings(prev => ({
        ...prev,
        allowedDomains: [...(prev.allowedDomains || []), cleanDomain]
      }));
      setDomainInput('');
      toast.success(`Domain ${cleanDomain} added to whitelist`);
    }
  };

  const handleRemoveDomain = (domainToRemove: string) => {
    setSettings(prev => ({
      ...prev,
      allowedDomains: (prev.allowedDomains || []).filter(d => d !== domainToRemove)
    }));
  };

  const handleSendTestPayload = async () => {
    setIsSendingTest(true);
    try {
      const payload = {
        name: testPayloadName,
        email: testPayloadEmail,
        phone: testPayloadPhone,
        company: testPayloadCompany,
        budget: Number(testPayloadBudget) || 10000,
        message: 'Interactive live test payload sent directly from Form Studio.'
      };
      await api.post(`/api/public/capture/${formId}`, payload);
      toast.success('Live test payload dispatched & captured!');
      fetchForm(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to dispatch test payload');
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleTestMetaCapi = async () => {
    const capi = settings.metaCapi || {};
    if (!capi.pixelId?.trim()) {
      toast.error('Enter a Meta Pixel / Dataset ID first');
      return;
    }
    if (!capi.accessToken?.trim() && !capi.hasAccessToken) {
      toast.error('Paste your Meta CAPI Access Token first');
      return;
    }
    setIsTestingCapi(true);
    setCapiTestResult(null);
    try {
      const response = await api.post(`/api/forms/${formId}/capi/test`, {
        pixelId: capi.pixelId.trim(),
        accessToken: capi.accessToken?.trim() || undefined,
        testEventCode: capi.testEventCode?.trim() || undefined,
        eventName: capi.eventName || 'Lead',
        currency: capi.currency || 'INR',
        value: capi.defaultValue !== undefined ? Number(capi.defaultValue) : undefined,
      });
      const resData = response.data?.data || response.data;
      setCapiTestResult(resData);
      toast.success(`Meta CAPI test event received (${resData.eventsReceived ?? 1} event)`);
    } catch (err: any) {
      const resData = err.response?.data?.data;
      const errMsg = err.response?.data?.error || err.message || 'Meta CAPI test request failed';
      setCapiTestResult(resData || { success: false, error: errMsg });
      toast.error(errMsg);
    } finally {
      setIsTestingCapi(false);
    }
  };

  const handlePublish = async () => {
    if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    if (maxWaitTimeoutRef.current) clearTimeout(maxWaitTimeoutRef.current);
    setIsPublishing(true);
    try {
      if (formType !== 'HEADLESS_ENDPOINT') {
        for (const field of fields) {
          if (!field.label && !['DIVIDER', 'PARAGRAPH'].includes(field.type)) {
            toast.error('All input fields must have a label before publishing');
            setIsPublishing(false);
            return;
          }
        }
      }

      setIsActive(true);

      const isHeadlessMode = formType === 'HEADLESS_ENDPOINT' || settings.isHeadless;
      const isSalesMode = isHeadlessMode
        ? (settings.isSalesActivity !== false && settings.salesSettings?.isSalesActivity !== false)
        : (formType === 'SALES_ACTIVITY');

      const payload = {
        title,
        description,
        isActive: true,
        formType: isHeadlessMode ? 'HEADLESS_ENDPOINT' : formType,
        formCode,
        settings: {
          ...settings,
          isHeadless: isHeadlessMode,
          isSalesActivity: isSalesMode,
          pages,
          disallowDuplicateSubmissions: Boolean(settings.disallowDuplicateSubmissions),
          redirectUrl: settings.redirectUrl || '',
          pixelEventName: settings.pixelEventName || 'Lead',
          salesSettings: {
            ...(settings.salesSettings || {}),
            isSalesActivity: isSalesMode
          }
        },
        fields: fields.map((f, index) => {
          const autoKey = f.name || f.label.toLowerCase().replace(/[^a-z0-9]/g, '_') || `field_${index + 1}`;
          return { ...f, order: index, name: autoKey, mapping: f.mapping || autoKey, pageId: f.pageId || 'page_1' };
        })
      };

      const res = await api.patch(`/api/forms/${formId}`, payload);
      const updatedForm = res.data?.data?.form;
      if (updatedForm?.settings) {
        setSettings(prev => ({
          ...prev,
          ...(updatedForm.settings || {}),
          disallowDuplicateSubmissions: Boolean(updatedForm.settings.disallowDuplicateSubmissions),
          redirectUrl: updatedForm.settings.redirectUrl || prev.redirectUrl || '',
          metaCapi: {
            ...(prev.metaCapi || {}),
            ...(updatedForm.settings.metaCapi || {}),
            accessToken: '',
            clearAccessToken: false,
          }
        }));
      }
      lastSavedStateRef.current = serializeFormState(title, description, true, formType, formCode, payload.settings, fields, pages);
      setSaveStatus('saved');
      toast.success('Form published successfully! All changes are live.');
    } catch (error) {
      console.error('Failed to publish form:', error);
      toast.error('Failed to publish changes');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleSave = async () => {
    if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    if (maxWaitTimeoutRef.current) clearTimeout(maxWaitTimeoutRef.current);
    setIsSaving(true);
    try {
      if (formType !== 'HEADLESS_ENDPOINT') {
        for (const field of fields) {
          if (!field.label && !['DIVIDER', 'PARAGRAPH'].includes(field.type)) {
            toast.error('All input fields must have a label');
            setIsSaving(false);
            return;
          }
        }
      }

      await performAutoSave();
      toast.success('Form draft saved');
    } catch (error) {
      console.error('Failed to save form:', error);
      toast.error('Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmRegenerateKey = async () => {
    setIsRegeneratingKey(true);
    try {
      const res = await api.post(`/api/forms/${formId}/api-key/regenerate`);
      setApiKey(res.data.data.apiKey);
      toast.success('API key regenerated successfully');
      setShowRegenerateConfirm(false);
    } catch (err) {
      toast.error('Failed to regenerate API key');
    } finally {
      setIsRegeneratingKey(false);
    }
  };

  const handleRotatePaymentSecret = async () => {
    setIsRotatingPaymentSecret(true);
    try {
      const res = await api.post(`/api/forms/${formId}/payment-webhook-secret`);
      setPaymentWebhookSecret(res.data.data.secret);
      setHasPaymentWebhookSecret(true);
      setShowPaymentSecretConfirm(false);
      toast.success('Payment webhook secret generated. Copy it now; it will not be shown again.');
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to generate payment webhook secret');
    } finally {
      setIsRotatingPaymentSecret(false);
    }
  };

  const handleExportCsv = () => {
    const token = getAuthToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    const downloadUrl = `${getApiBase()}/api/forms/${formId}/export/csv${qs}`;
    window.open(downloadUrl, '_blank');
    toast.success('Downloading submissions CSV...');
  };

  const handleSelectAllSubmissions = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedSubIds(filteredSubmissions.map(s => s.id));
    } else {
      setSelectedSubIds([]);
    }
  };

  const handleToggleSubSelection = (id: string) => {
    setSelectedSubIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const promptDeleteSubmissions = (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const isSingle = ids.length === 1;
    const linkedLeadsCount = submissions.filter(s => ids.includes(s.id) && Boolean(s.leadId)).length;
    
    let leadWarning = '';
    if (linkedLeadsCount > 0) {
      leadWarning = ` (${linkedLeadsCount} of these submissions are synced to the CRM Lead Pipeline. The linked Lead and Sales Activity logs will also be permanently deleted from the pipeline).`;
    }

    setConfirmDeleteModal({
      open: true,
      title: isSingle ? 'Delete Form Submission' : `Delete ${ids.length} Selected Submissions`,
      description: isSingle
        ? `Are you sure you want to delete this submission?${leadWarning} This action cannot be undone.`
        : `Are you sure you want to delete ${ids.length} selected submissions?${leadWarning} This action cannot be undone.`,
      idsToDelete: ids
    });
  };

  const executeDeleteSubmissions = async () => {
    const ids = confirmDeleteModal.idsToDelete;
    if (!ids || ids.length === 0) return;

    setDeletingSubmissions(true);
    try {
      if (ids.length === 1) {
        await api.delete(`/api/forms/submissions/${ids[0]}`);
      } else {
        await api.post(`/api/forms/${effectiveId}/submissions/bulk-delete`, { submissionIds: ids });
      }

      toast.success(`Deleted ${ids.length} submission(s) and synced CRM lead pipeline records.`);
      
      setSubmissions(prev => prev.filter(s => !ids.includes(s.id)));
      setSelectedSubIds(prev => prev.filter(id => !ids.includes(id)));
      if (selectedSubmission && ids.includes(selectedSubmission.id)) {
        setSelectedSubmission(null);
      }
      setConfirmDeleteModal({ open: false, title: '', description: '', idsToDelete: [] });
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to delete submissions');
    } finally {
      setDeletingSubmissions(false);
    }
  };

  const handleImageUpload = async (file: File, target: 'header' | 'footer' | 'background') => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file (PNG, JPG, WebP, SVG, GIF)');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image file size exceeds 10MB limit');
      return;
    }

    const label = target === 'header' ? 'header banner' : target === 'footer' ? 'footer banner' : 'background image';
    const toastId = toast.loading(`Uploading ${label}...`);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'forms');

      const res = await api.post('/api/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const url = res.data?.url || res.data?.fileUrl || res.data?.data?.url || res.data?.data?.fileUrl;
      if (url) {
        const key = target === 'header' ? 'headerImage' : target === 'footer' ? 'footerImage' : 'backgroundImage';
        setSettings(prev => ({
          ...prev,
          [key]: url,
          ...(target === 'background' ? { backgroundType: 'image' } : {})
        }));
        toast.success(`${target === 'header' ? 'Header' : target === 'footer' ? 'Footer' : 'Background'} image uploaded successfully`, { id: toastId });
      } else {
        toast.error('Failed to get uploaded image URL', { id: toastId });
      }
    } catch (err: any) {
      console.error('Image upload error:', err);
      const msg = err.response?.data?.error || err.response?.data?.message || err.message || 'Failed to upload image';
      toast.error(msg, { id: toastId });
    }
  };

  // ── Field CRUD ────────────────────────────────────────────────
  const addField = (type: FieldType = 'TEXT') => {
    const ts = Date.now();
    const newField: FormField = {
      name: `field_${ts}`,
      label: type === 'HEADING' ? 'Section Title' : type === 'DIVIDER' ? '' : '',
      type,
      required: !['HEADING', 'PARAGRAPH', 'DIVIDER'].includes(type),
      placeholder: '',
      description: '',
      order: fields.length,
      mapping: `field_${ts}`,
      options: ['SELECT', 'RADIO', 'CHECKBOX'].includes(type) ? ['Option 1', 'Option 2'] : undefined,
      pageId: activePageId || pages[0]?.id || 'page_1'
    };
    setFields(prev => [...prev, newField]);
    setActiveFieldIndex(fields.length);
  };

  const removeField = (index: number) => {
    const field = fields[index];
    if (field && isMandatoryLeadField(field)) {
      toast.error('This field is mandatory for Lead Pipeline sync and cannot be removed.');
      return;
    }
    setFields(fields.filter((_, i) => i !== index));
    if (activeFieldIndex === index) setActiveFieldIndex(null);
  };

  const updateField = (index: number, key: keyof FormField, value: any) => {
    const field = fields[index];
    if (key === 'required' && !value && field && isMandatoryLeadField(field)) {
      toast.error('This field must remain required for Lead Pipeline sync.');
      return;
    }
    const newFields = [...fields];
    if (key === 'label') {
      const sanitizedKey = value.toLowerCase().replace(/[^a-z0-9]/g, '_');
      if (sanitizedKey && !newFields[index].id) {
        newFields[index].name = sanitizedKey;
        newFields[index].mapping = sanitizedKey;
      }
    }
    newFields[index] = { ...newFields[index], [key]: value };
    setFields(newFields);
  };

  const addOption = (fieldIndex: number) => {
    const currentOptions = Array.isArray(fields[fieldIndex].options) && fields[fieldIndex].options.length > 0
      ? [...fields[fieldIndex].options] 
      : ['Option 1'];
    currentOptions.push(`Option ${currentOptions.length + 1}`);
    updateField(fieldIndex, 'options', currentOptions);
  };

  const updateOption = (fieldIndex: number, optionIndex: number, value: string) => {
    const currentOptions = Array.isArray(fields[fieldIndex].options) && fields[fieldIndex].options.length > 0
      ? [...fields[fieldIndex].options] 
      : ['Option 1'];
    currentOptions[optionIndex] = value;
    updateField(fieldIndex, 'options', currentOptions);
  };

  const removeOption = (fieldIndex: number, optionIndex: number) => {
    const currentOptions = Array.isArray(fields[fieldIndex].options) && fields[fieldIndex].options.length > 0
      ? [...fields[fieldIndex].options] 
      : ['Option 1'];
    if (currentOptions.length <= 1) return;
    currentOptions.splice(optionIndex, 1);
    updateField(fieldIndex, 'options', currentOptions);
  };

  // ── Drag & Drop ───────────────────────────────────────────────
  const handleDragStart = (index: number) => setDraggedIndex(index);
  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragOverIndex !== index) setDragOverIndex(index);
  };
  const handleDrop = (dropIndex: number) => {
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null); setDragOverIndex(null); return;
    }
    const newFields = [...fields];
    const item = newFields.splice(draggedIndex, 1)[0];
    newFields.splice(dropIndex, 0, item);
    setFields(newFields);
    if (activeFieldIndex === draggedIndex) setActiveFieldIndex(dropIndex);
    setDraggedIndex(null); setDragOverIndex(null);
  };
  const handleDragEnd = () => { setDraggedIndex(null); setDragOverIndex(null); };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied!`);
  };

  const filteredSubmissions = submissions.filter(sub => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return sub.values?.some((v: any) => String(v.value || '').toLowerCase().includes(q)) || String(sub.ipAddress || '').toLowerCase().includes(q);
  });

  const accentColor = settings.buttonColor || '#4f46e5';

  // ── Helper: render the input preview for a field ──────────────
  const renderFieldPreview = (field: FormField, index: number, isExpanded: boolean) => {
    switch (field.type) {
      case 'TEXTAREA':
        return isExpanded ? (
          <textarea
            rows={2}
            value={field.placeholder || ''}
            onChange={(e) => updateField(index, 'placeholder', e.target.value)}
            placeholder="Type placeholder text for long answer..."
            className="w-full px-3.5 py-2 bg-zinc-50 dark:bg-zinc-800/50 border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-violet-400 focus:border-violet-600 focus:border-solid rounded-xl text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none transition-all placeholder:text-zinc-400 placeholder:italic resize-none"
          />
        ) : (
          <div className="w-full h-16 bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 text-xs text-zinc-400">
            {field.placeholder || 'Long text answer'}
          </div>
        );
      case 'RADIO':
      case 'CHECKBOX':
      case 'SELECT': {
        const optionsList = Array.isArray(field.options) && field.options.length > 0 
          ? field.options 
          : ['Option 1', 'Option 2'];

        if (isExpanded) {
          return (
            <div className="space-y-2 pt-1">
              {optionsList.map((opt: string, optIdx: number) => (
                <div key={optIdx} className="flex items-center gap-2.5 group/opt">
                  {field.type === 'RADIO' && (
                    <div className="w-4 h-4 rounded-full border-2 border-zinc-400 dark:border-zinc-600 shrink-0" />
                  )}
                  {field.type === 'CHECKBOX' && (
                    <div className="w-4 h-4 rounded border-2 border-zinc-400 dark:border-zinc-600 shrink-0" />
                  )}
                  {field.type === 'SELECT' && (
                    <span className="text-xs font-mono text-zinc-400 shrink-0 w-4 text-center">{optIdx + 1}.</span>
                  )}
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => updateOption(index, optIdx, e.target.value)}
                    placeholder={`Option ${optIdx + 1}`}
                    className="flex-1 px-2 py-1 text-xs text-zinc-800 dark:text-zinc-200 bg-transparent border-b border-transparent hover:border-zinc-300 dark:hover:border-zinc-700 focus:border-violet-500 focus:outline-none transition-colors"
                  />
                  {optionsList.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeOption(index, optIdx);
                      }}
                      className="p-1 text-zinc-400 hover:text-red-500 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors opacity-0 group-hover/opt:opacity-100"
                      title="Remove option"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

              {/* Add Option Row */}
              <div className="flex items-center gap-2.5 pt-1">
                {field.type === 'RADIO' && (
                  <div className="w-4 h-4 rounded-full border-2 border-dashed border-zinc-300 dark:border-zinc-700 shrink-0" />
                )}
                {field.type === 'CHECKBOX' && (
                  <div className="w-4 h-4 rounded border-2 border-dashed border-zinc-300 dark:border-zinc-700 shrink-0" />
                )}
                {field.type === 'SELECT' && (
                  <span className="text-xs font-mono text-zinc-300 dark:text-zinc-600 shrink-0 w-4 text-center">{optionsList.length + 1}.</span>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    addOption(index);
                  }}
                  className="text-xs text-violet-600 dark:text-violet-400 hover:underline font-semibold flex items-center gap-1.5 py-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add option</span>
                </button>
              </div>
            </div>
          );
        }

        // Inactive preview state
        if (field.type === 'RADIO') {
          return (
            <div className="space-y-1.5">
              {optionsList.map((opt: string, i: number) => (
                <label key={i} className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="w-4 h-4 border-2 border-zinc-300 dark:border-zinc-600 rounded-full shrink-0" />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          );
        }

        if (field.type === 'CHECKBOX') {
          return (
            <div className="space-y-1.5">
              {optionsList.map((opt: string, i: number) => (
                <label key={i} className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="w-4 h-4 border-2 border-zinc-300 dark:border-zinc-600 rounded shrink-0" />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          );
        }

        return (
          <div className="w-full bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-zinc-400 flex items-center justify-between">
            <span>{optionsList[0] || 'Select an option'}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </div>
        );
      }
      case 'RATING':
        return (
          <div className="flex gap-1.5">
            {[1,2,3,4,5].map(s => (
              <Star key={s} className="w-4 h-4 fill-amber-400 text-amber-400 cursor-default" />
            ))}
          </div>
        );
      case 'FILE_UPLOAD':
        return <div className="w-full border-2 border-dashed border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-4 text-center text-xs text-zinc-400">Click or drag to upload file</div>;
      case 'DATE':
      case 'DATETIME':
        return isExpanded ? (
          <input
            type="text"
            value={field.placeholder || ''}
            onChange={(e) => updateField(index, 'placeholder', e.target.value)}
            placeholder="Placeholder date format (e.g. mm/dd/yyyy)..."
            className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-violet-400 focus:border-violet-600 focus:border-solid rounded-xl text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none transition-all placeholder:text-zinc-400 placeholder:italic"
          />
        ) : (
          <div className="w-full bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-zinc-400">
            {field.placeholder || 'mm/dd/yyyy'}
          </div>
        );
      case 'PHONE':
        return (
          <div className="w-full pointer-events-none opacity-95">
            <CountryPhoneInput
              placeholder={field.placeholder || '10-digit mobile number'}
              value=""
              disabled
            />
          </div>
        );
      case 'EMAIL':
        return isExpanded ? (
          <div className="relative">
            <input
              type="text"
              value={field.placeholder || ''}
              onChange={(e) => updateField(index, 'placeholder', e.target.value)}
              placeholder="you@company.com"
              className="w-full pl-9 pr-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-violet-400 focus:border-violet-600 focus:border-solid rounded-xl text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none transition-all placeholder:text-zinc-400 placeholder:italic"
            />
            <span className="text-zinc-400 text-xs font-bold absolute left-3.5 top-3">@</span>
          </div>
        ) : (
          <div className="w-full bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-zinc-400 flex items-center gap-2">
            <span className="text-zinc-400 font-bold">@</span>
            <span>{field.placeholder || 'you@company.com'}</span>
          </div>
        );
      default:
        return isExpanded ? (
          <input
            type="text"
            value={field.placeholder || ''}
            onChange={(e) => updateField(index, 'placeholder', e.target.value)}
            placeholder="Type placeholder text here (e.g. Jane Doe)..."
            className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-violet-400 focus:border-violet-600 focus:border-solid rounded-xl text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none transition-all placeholder:text-zinc-400 placeholder:italic"
          />
        ) : (
          <div className="w-full bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-zinc-400">
            {field.placeholder || 'Your answer'}
          </div>
        );
    }
  };

  if (isLoading || !formId || formId === 'default') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[70vh] gap-3">
        <LogoLoader size={48} className="w-12 h-12 text-violet-600 animate-spin" />
        <p className="text-xs text-zinc-500 font-medium">Loading Form Studio...</p>
      </div>
    );
  }

  const effectiveId = formCode || slug;
  const isHeadless = formType === 'HEADLESS_ENDPOINT' || settings.isHeadless;
  const captureUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/public/capture/${effectiveId}` : `/api/public/capture/${effectiveId}`;
  const publicUrl = isHeadless ? captureUrl : (typeof window !== 'undefined' ? `${window.location.origin}/f/${effectiveId}` : `/f/${effectiveId}`);
  const jsEmbedCode = `<div id="form-container-${effectiveId}"></div>\n<script src="${typeof window !== 'undefined' ? window.location.origin : ''}/form-embed.js" data-form-slug="${effectiveId}" data-target="#form-container-${effectiveId}" async></script>`;
  const iframeEmbedCode = `<iframe src="${publicUrl}?embed=true" width="100%" height="600" frameborder="0" style="border:none; border-radius:12px; overflow:hidden;" allow="camera; microphone; autoplay; encrypted-media;"></iframe>`;

  return (
    <div className="flex-1 space-y-6 p-4 md:p-8 pt-6 bg-zinc-100 dark:bg-zinc-950 min-h-screen">
      {/* ─── TOP HEADER BAR ─────────────────────────────────────── */}
      <div className="flex items-center justify-between flex-wrap gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/forms')} className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-white rounded-xl hover:bg-zinc-200/50 dark:hover:bg-zinc-800/60 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white truncate max-w-md">
                {title || 'Untitled Form'}
              </h2>
              {effectiveId && (
                <button onClick={() => copyToClipboard(effectiveId, 'Form ID')} title="Copy 10-Digit Form ID" className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700 transition-colors">
                  <Tag className="w-3 h-3 text-violet-500" />
                  <span>#{effectiveId}</span>
                </button>
              )}
              {/* Form Purpose Badge */}
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                (isHeadless ? (settings.isSalesActivity !== false && settings.salesSettings?.isSalesActivity !== false) : formType === 'SALES_ACTIVITY')
                  ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-500/30'
                  : 'bg-violet-50 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300 border-violet-500/30'
              }`}>
                {(isHeadless ? (settings.isSalesActivity !== false && settings.salesSettings?.isSalesActivity !== false) : formType === 'SALES_ACTIVITY') ? (
                  <>
                    <Zap className="w-3 h-3 text-amber-500" />
                    <span>Sales Form</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-3 h-3 text-violet-500" />
                    <span>Form</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Form ID: <span className="font-mono text-zinc-700 dark:text-zinc-300">#{effectiveId}</span> • Views: <strong>{viewsCount}</strong> • Submissions: <strong>{submissions.length}</strong> ({conversionRate}% CVR)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {!isHeadless && (
            <>


              <button 
                type="button"
                onClick={() => setShowDesignPanel(!showDesignPanel)} 
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all shadow-xs ${
                  showDesignPanel 
                    ? 'bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 border-violet-200 dark:border-violet-800 ring-2 ring-violet-500/10' 
                    : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                }`}
                title="Toggle Design & Theme Side Panel"
              >
                <Palette className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Design Panel</span>
                {showDesignPanel && <span className="w-1.5 h-1.5 rounded-full bg-violet-600 dark:bg-violet-400" />}
              </button>
            </>
          )}
          <label className="flex items-center gap-2 cursor-pointer select-none bg-white dark:bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
            <div className="relative">
              <input type="checkbox" className="sr-only peer" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              <div className="w-10 h-5 bg-gray-200 dark:bg-zinc-700 rounded-full peer-checked:bg-emerald-600 transition-colors" />
              <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform peer-checked:translate-x-5" />
            </div>
            <span className="text-xs font-bold text-gray-700 dark:text-zinc-300">{isActive ? 'Active (Live)' : 'Draft (Paused)'}</span>
          </label>
          <a 
            href={isHeadless ? '#' : `/f/${effectiveId}`} 
            target={isHeadless ? '_self' : '_blank'} 
            rel="noopener noreferrer" 
            onClick={(e) => {
              if (isHeadless) {
                e.preventDefault();
                copyToClipboard(captureUrl, 'Submission URL');
              }
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all shadow-xs"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isHeadless ? 'Copy Submission URL' : 'Preview'}</span>
          </a>



          {/* Live Auto-Save Status Indicator */}
          {saveStatus === 'saving' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/60 border border-violet-200/60 dark:border-violet-800 rounded-xl shadow-xs animate-in fade-in duration-150">
              <LogoLoader size={12} className="w-3 h-3 animate-spin text-violet-600 dark:text-violet-400" />
              <span className="hidden sm:inline">Saving draft...</span>
            </div>
          )}
          {saveStatus === 'saved' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-500/20 rounded-xl shadow-xs animate-in fade-in duration-150">
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">Saved</span>
            </div>
          )}
          {saveStatus === 'unsaved' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border border-amber-500/20 rounded-xl shadow-xs animate-in fade-in duration-150">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span className="hidden sm:inline">Unsaved</span>
            </div>
          )}
          {saveStatus === 'error' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/60 border border-red-500/20 rounded-xl shadow-xs animate-in fade-in duration-150">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
              <span className="hidden sm:inline">Save error</span>
            </div>
          )}

          {/* Primary "Publish Changes" Action Button */}
          <button 
            onClick={handlePublish} 
            disabled={isPublishing || saveStatus === 'saving'} 
            className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-xl transition-all shadow-md shadow-violet-500/20 active:scale-95 disabled:opacity-50"
            title="Publish latest changes live"
          >
            {isPublishing ? (
              <>
                <LogoLoader size={16} className="w-4 h-4 animate-spin text-white" />
                <span>Publishing...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Publish Changes</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ─── TABS ───────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 border-b border-zinc-200 dark:border-zinc-800 pb-px">
        {(isHeadless ? [
          { id: 'editor', label: 'Capture Dashboard', icon: Sparkles },
          { id: 'submissions', label: `Submissions (${submissions.length})`, icon: Download },
        ] : [
          { id: 'editor', label: 'Form Builder', icon: FileText },
          { id: 'integrations', label: 'Developer API & Sales Engine', icon: Code },
          { id: 'submissions', label: `Submissions (${submissions.length})`, icon: Download },
        ]).map(tab => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all border-b-2 ${isSelected ? 'border-violet-600 text-violet-600 dark:text-violet-400 bg-white dark:bg-zinc-900 border-x border-t border-zinc-200 dark:border-zinc-800' : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100/60 dark:hover:bg-zinc-800/40'}`}>
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════════
          HEADLESS DATA INGESTION DASHBOARD (When HEADLESS_ENDPOINT is active)
          ══════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'editor' && isHeadless && (
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Top Ingestion Endpoint Card – Clean 180workspace SaaS Pro Max Theme */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-6 sm:p-7 shadow-xs relative overflow-hidden space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 border border-violet-200/80 dark:border-violet-800 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-violet-500" />
                  Website Form Data Capture
                </span>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                  #{effectiveId}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  (settings.isSalesActivity !== false && settings.salesSettings?.isSalesActivity !== false)
                    ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-500/30'
                    : 'bg-violet-50 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300 border-violet-500/30'
                }`}>
                  {(settings.isSalesActivity !== false && settings.salesSettings?.isSalesActivity !== false) ? 'Sales Pipeline Sync' : 'General Data Collection'}
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
                {title || 'Website Form Data Capture'}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                Connect your existing website form (WordPress, Webflow, Framer, React, or plain HTML). Submissions are captured automatically with zero initial setup.
              </p>
            </div>

            {/* Ingestion Link Box */}
            <div className="space-y-1.5 pt-1">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Your Website Form Submission Link (Action URL)
              </label>
              <div className="flex items-center gap-2 bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl p-2 pl-3">
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold font-mono bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800 uppercase tracking-wider">
                  POST
                </span>
                <input
                  readOnly
                  value={captureUrl}
                  className="flex-1 bg-transparent text-xs sm:text-sm font-mono text-zinc-800 dark:text-zinc-200 focus:outline-none select-all"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(captureUrl, 'Submission URL')}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-xl transition-all shadow-xs shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy URL</span>
                </button>
              </div>
            </div>

            {/* Friendly 3-Step Guide */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <div className="p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-100 dark:border-zinc-800 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  <span className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400 text-[11px] flex items-center justify-center font-black">1</span>
                  <span>Paste URL in Form</span>
                </div>
                <p className="text-[11px] text-zinc-500 leading-tight">
                  Add this link as your form&apos;s action URL or POST endpoint.
                </p>
              </div>

              <div className="p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-100 dark:border-zinc-800 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  <span className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400 text-[11px] flex items-center justify-center font-black">2</span>
                  <span>Auto-Discovers Fields</span>
                </div>
                <p className="text-[11px] text-zinc-500 leading-tight">
                  Zero setup required — all input names are detected automatically.
                </p>
              </div>

              <div className="p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-100 dark:border-zinc-800 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  <span className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400 text-[11px] flex items-center justify-center font-black">3</span>
                  <span>Instant CRM & Leads</span>
                </div>
                <p className="text-[11px] text-zinc-500 leading-tight">
                  Submissions flow directly into your CRM Deals & Submissions table.
                </p>
              </div>
            </div>
          </div>

          {/* ── 1-CLICK INTEGRATION CODE GENERATOR ── */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <Code className="w-4 h-4 text-violet-600" />
                  How to Connect Your Website Form
                </h3>
                <p className="text-xs text-zinc-500">Copy ready-to-paste snippets for your custom website, CMS, or web app.</p>
              </div>
              <div className="flex gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
                {(['html', 'react', 'webflow', 'curl', 'python'] as const).map(tab => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setHeadlessSnippetTab(tab)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      headlessSnippetTab === tab 
                        ? 'bg-white dark:bg-zinc-900 text-violet-600 shadow-xs' 
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {tab === 'html' ? 'HTML Form' : tab === 'react' ? 'React / Next.js' : tab === 'webflow' ? 'Webflow / Framer' : tab.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative bg-zinc-900 dark:bg-zinc-950 rounded-xl p-4.5 border border-zinc-800 text-xs font-mono text-zinc-200 overflow-x-auto">
              {headlessSnippetTab === 'html' && (
                <pre className="leading-relaxed">
{`<!-- Standard HTML Form (WordPress, Webflow, Static HTML) -->
<form action="${captureUrl}" method="POST">
  <!-- Optional Honeypot spam shield (hidden from humans, traps bots) -->
  <input type="text" name="_gotcha" style="display:none !important" tabindex="-1" autocomplete="off" />

  <!-- Optional custom redirect URL after submit -->
  <input type="hidden" name="_next" value="https://yourwebsite.com/thank-you" />

  <!-- Any custom form inputs (automatically discovered & structured!) -->
  <input type="text" name="name" placeholder="Full Name" required />
  <input type="email" name="email" placeholder="Work Email" required />
  <input type="tel" name="phone" placeholder="Phone Number" />
  <input type="text" name="company" placeholder="Company Name" />
  <input type="number" name="budget" placeholder="Estimated Budget ($)" />
  <textarea name="message" placeholder="Project Details"></textarea>

  <button type="submit">Submit Inquiry</button>
</form>`}
                </pre>
              )}

              {headlessSnippetTab === 'react' && (
                <pre className="leading-relaxed">
{`// Modern React / Next.js / Vue AJAX Handler (No Page Reload)
const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const formData = new FormData(e.currentTarget);
  const data = Object.fromEntries(formData.entries());

  const response = await fetch('${captureUrl}', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      ...data,
      // Optional Meta CAPI EMQ boost fields (auto-extracted when present)
      _fbp: document.cookie.match(/(?:^|; )_fbp=([^;]*)/)?.[1],
      _fbc: document.cookie.match(/(?:^|; )_fbc=([^;]*)/)?.[1],
      _event_id: crypto.randomUUID(),
    })
  });

  const result = await response.json();
  if (result.success) {
    alert('Lead captured and Deal created in CRM!');
  }
};`}
                </pre>
              )}

              {headlessSnippetTab === 'webflow' && (
                <div className="font-sans text-xs space-y-2 text-zinc-300 py-1">
                  <p className="font-semibold text-white">How to connect Webflow / Framer in 30 seconds:</p>
                  <ol className="list-decimal pl-5 space-y-1 text-zinc-400">
                    <li>Select your Form element in Webflow Designer or Framer.</li>
                    <li>In the Form Settings panel, set <strong className="text-white">Method</strong> to <code className="bg-zinc-800 px-1.5 py-0.5 rounded text-emerald-400 font-mono">POST</code>.</li>
                    <li>Set <strong className="text-white">Action / URL</strong> to <code className="bg-zinc-800 px-1.5 py-0.5 rounded text-violet-400 font-mono">{captureUrl}</code>.</li>
                    <li>Ensure input fields have clean names (<code className="text-zinc-300">name</code>, <code className="text-zinc-300">email</code>, <code className="text-zinc-300">phone</code>, <code className="text-zinc-300">company</code>, <code className="text-zinc-300">budget</code>).</li>
                    <li>Publish your site! Submissions will flow into 180workspace CRM instantly.</li>
                  </ol>
                </div>
              )}

              {headlessSnippetTab === 'curl' && (
                <pre className="leading-relaxed">
{`curl -X POST "${captureUrl}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Sarah Connor",
    "email": "sarah@cyberdyne.io",
    "phone": "+1 (555) 321-9988",
    "city": "Mumbai",
    "state": "MH",
    "postal_code": "400001",
    "country": "IN",
    "amount": 1999,
    "currency": "INR",
    "order_id": "ORD-1001",
    "fbclid": "IwAR_OPTIONAL_CLICK_ID",
    "_event_id": "dedup_evt_1001"
  }'`}
                </pre>
              )}

              {headlessSnippetTab === 'python' && (
                <pre className="leading-relaxed">
{`import requests

url = "${captureUrl}"
payload = {
    "name": "Sarah Connor",
    "email": "sarah@cyberdyne.io",
    "phone": "+1 (555) 321-9988",
    "company": "Cyberdyne Systems",
    "budget": 10000,
    "message": "Interested in enterprise CRM and automated lead capture."
}

response = requests.post(url, json=payload)
print(response.json())`}
                </pre>
              )}
            </div>
          </div>

          {/* ── AUTO-DISCOVERED SCHEMA & CRM FIELD MAPPING TABLE ── */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-violet-600" />
                  Auto-Discovered Schema & CRM Field Mappings
                </h3>
                <p className="text-xs text-zinc-500">
                  {fields.length === 0 
                    ? "No fields captured yet. Send a test payload or connect your form to auto-discover keys."
                    : `${fields.length} dynamic fields registered. You can customize field names and target CRM attributes.`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => addField('TEXT')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/60 border border-violet-200 dark:border-violet-800 rounded-xl hover:bg-violet-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Custom Field</span>
              </button>
            </div>

            {fields.length === 0 ? (
              <div className="p-8 border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-violet-50 dark:bg-violet-950/60 text-violet-600 flex items-center justify-center mx-auto">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Schema-Free Auto-Discovery Ready</p>
                <p className="text-[11px] text-zinc-500 max-w-sm mx-auto">
                  Send your first form submission via HTML, React, or the Live Simulator below. All JSON/Form keys will be mapped automatically!
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-800/50 text-zinc-500 uppercase tracking-wider text-[10px] border-b border-zinc-100 dark:border-zinc-800">
                    <tr>
                      <th className="px-4 py-2.5">Field Label</th>
                      <th className="px-4 py-2.5">Discovered Payload Key</th>
                      <th className="px-4 py-2.5">Inferred Type</th>
                      <th className="px-4 py-2.5">CRM Lead Mapping</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {fields.map((field, idx) => (
                      <tr key={idx} className="hover:bg-zinc-50/60 dark:hover:bg-zinc-800/30 transition-colors">
                        <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-white">
                          <input
                            type="text"
                            value={field.label}
                            onChange={(e) => updateField(idx, 'label', e.target.value)}
                            className="px-2.5 py-1 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-xs w-48 font-semibold"
                          />
                        </td>
                        <td className="px-4 py-2.5 font-mono text-zinc-600 dark:text-zinc-300">
                          <span className="bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded text-[11px]">
                            {field.mapping || field.name || field.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 border border-violet-200/60 dark:border-violet-800">
                            {field.type}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <select
                            value={field.mapping || ''}
                            onChange={(e) => updateField(idx, 'mapping', e.target.value)}
                            className="px-2.5 py-1 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-xs text-zinc-800 dark:text-zinc-200"
                          >
                            <option value={field.mapping || field.name || ''}>{(field.mapping || field.name || 'Custom Key')} (Direct Key)</option>
                            <option value="name">Client Name</option>
                            <option value="email">Client Email</option>
                            <option value="phone">Phone Number</option>
                            <option value="company">Company Name</option>
                            <option value="budget">Deal Budget / Value</option>
                          </select>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => removeField(idx)}
                            className="p-1 text-zinc-400 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── SPAM SHIELD & SECURITY WHITELIST ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-xs p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Authorized Website Domains (CORS)</h3>
              </div>
              <p className="text-xs text-zinc-500">
                Limit submissions to specific website domains (leave empty to accept from any origin).
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="e.g. myagency.com or https://site.webflow.io"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddDomain())}
                  className="flex-1 px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddDomain}
                  className="px-3.5 py-2 text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-xl transition-colors"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(settings.allowedDomains || []).map((dom, i) => (
                  <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700">
                    <span>{dom}</span>
                    <button type="button" onClick={() => handleRemoveDomain(dom)} className="hover:text-red-500">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-xs p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-violet-600" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Spam Bot Shield (Honeypot)</h3>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Custom Honeypot Field Name
                  </label>
                  <input
                    type="text"
                    value={settings.honeypotField || '_gotcha'}
                    onChange={(e) => setSettings(prev => ({ ...prev, honeypotField: e.target.value }))}
                    placeholder="_gotcha"
                    className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">
                    Any automated spam bots filling this hidden input will be silently quarantined without polluting your CRM pipeline.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════════
          TAB 1: GOOGLE FORMS–STYLE INLINE BUILDER + RIGHT DESIGN PANEL
          ══════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'editor' && !isHeadless && (
        <div className="flex flex-col lg:flex-row gap-6 items-start justify-center max-w-6xl mx-auto" onClick={(e) => {
          const target = e.target as HTMLElement;
          if (!target.closest('[data-field-card]') && !target.closest('[data-form-header]') && !target.closest('[data-design-panel]')) {
            setActiveFieldIndex(null);
            setEditingTitle(false);
            setEditingDescription(false);
          }
        }}>
          {/* ─── CENTER FORM CANVAS ───────────────────────────────────── */}
          <div className="flex-1 max-w-2xl w-full space-y-3">

            {/* ─── MULTI-PAGE STEPPER & SECTION BAR (Google Forms Style) ─── */}
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-3 shadow-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap pb-2.5 border-b border-zinc-100 dark:border-zinc-800 mb-2.5">
                <div className="flex items-center gap-2">
                  <div className="p-1 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-zinc-900 dark:text-white">Form Pages & Steps</span>
                    <span className="text-[11px] text-zinc-400 ml-1.5 font-medium">({pages.length} {pages.length === 1 ? 'page' : 'pages'})</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addPage}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/60 border border-violet-200/80 dark:border-violet-800 rounded-xl hover:bg-violet-100 dark:hover:bg-violet-900/60 transition-all active:scale-95 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Page / Step</span>
                </button>
              </div>

              {/* Page Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
                {pages.map((page, pIdx) => {
                  const isCurrentPage = page.id === activePageId;
                  const pageFieldCount = fields.filter(f => (f.pageId || 'page_1') === page.id).length;
                  return (
                    <div
                      key={page.id}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all shrink-0 cursor-pointer select-none ${
                        isCurrentPage
                          ? 'bg-violet-50/80 dark:bg-violet-950/80 text-violet-700 dark:text-violet-300 border-violet-300 dark:border-violet-700 ring-2 ring-violet-500/10 shadow-xs'
                          : 'bg-zinc-50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                      onClick={() => setActivePageId(page.id)}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                          isCurrentPage ? 'bg-violet-600 text-white' : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'
                        }`}>
                          {pIdx + 1}
                        </span>
                        <span className="max-w-[130px] truncate">{page.title || `Page ${pIdx + 1}`}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-zinc-200/60 dark:bg-zinc-700/80 text-zinc-600 dark:text-zinc-300 font-mono">
                          {pageFieldCount}
                        </span>
                      </div>

                      {/* Action buttons on tab */}
                      {pages.length > 1 && (
                        <div className="flex items-center gap-0.5 ml-1 border-l border-zinc-200 dark:border-zinc-700 pl-1" onClick={(e) => e.stopPropagation()}>
                          {pIdx > 0 && (
                            <button
                              type="button"
                              onClick={() => movePage(pIdx, pIdx - 1)}
                              title="Move step left"
                              className="p-1 hover:text-violet-600 text-zinc-400 rounded hover:bg-zinc-200/50 dark:hover:bg-zinc-700 transition-colors"
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </button>
                          )}
                          {pIdx < pages.length - 1 && (
                            <button
                              type="button"
                              onClick={() => movePage(pIdx, pIdx + 1)}
                              title="Move step right"
                              className="p-1 hover:text-violet-600 text-zinc-400 rounded hover:bg-zinc-200/50 dark:hover:bg-zinc-700 transition-colors"
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removePage(page.id)}
                            title="Delete this step"
                            className="p-1 hover:text-red-600 text-zinc-400 rounded hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ─── MAIN FORM HEADER CARD (Always on Page 1) ──── */}
            {activePageId === (pages[0]?.id || 'page_1') && (
              <div 
                data-form-header
                className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-lg overflow-hidden transition-all"
                style={{ borderTopWidth: '6px', borderTopColor: accentColor }}
              >
                {/* Header Image Zone */}
                <div className="relative group">
                  {settings.headerImage ? (
                    <div className="relative">
                      <img 
                        src={settings.headerImage} 
                        alt="Form header" 
                        className="w-full h-40 object-cover"
                        draggable={false}
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                        <button onClick={() => headerFileRef.current?.click()} className="px-3 py-1.5 bg-white/90 text-zinc-800 text-xs font-semibold rounded-lg shadow-sm hover:bg-white transition-colors">
                          Change
                        </button>
                        <button onClick={() => setSettings(prev => ({ ...prev, headerImage: '' }))} className="px-3 py-1.5 bg-red-500/90 text-white text-xs font-semibold rounded-lg shadow-sm hover:bg-red-600 transition-colors">
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button 
                      onClick={() => headerFileRef.current?.click()} 
                      className="w-full py-4 flex items-center justify-center gap-2 text-xs text-zinc-400 hover:text-zinc-600 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors border-b border-zinc-100 dark:border-zinc-800"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <span>Add header image</span>
                    </button>
                  )}
                  <input ref={headerFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleImageUpload(f, 'header'); }} />
                </div>

                {/* Editable Title & Description */}
                <div className="p-6 pb-7 space-y-3">
                  {editingTitle ? (
                    <input
                      ref={titleRef}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      onBlur={() => setEditingTitle(false)}
                      onKeyDown={(e) => e.key === 'Enter' && setEditingTitle(false)}
                      placeholder="Untitled Form"
                      className="w-full text-2xl font-bold text-zinc-900 dark:text-white bg-transparent border-b-2 border-violet-500 focus:outline-none pb-1 placeholder:text-zinc-300"
                    />
                  ) : (
                    <h1 
                      onClick={() => setEditingTitle(true)} 
                      className="text-2xl font-bold text-zinc-900 dark:text-white cursor-text pb-1 border-b-2 border-transparent hover:border-zinc-200 dark:hover:border-zinc-700 transition-colors"
                    >
                      {title || <span className="text-zinc-300 dark:text-zinc-600">Untitled Form</span>}
                    </h1>
                  )}

                  {editingDescription ? (
                    <textarea
                      ref={descRef}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      onBlur={() => setEditingDescription(false)}
                      placeholder="Form description"
                      rows={2}
                      className="w-full text-sm text-zinc-600 dark:text-zinc-400 bg-transparent border-b-2 border-violet-500 focus:outline-none pb-1 resize-none placeholder:text-zinc-300"
                    />
                  ) : (
                    <p 
                      onClick={() => setEditingDescription(true)} 
                      className="text-sm text-zinc-600 dark:text-zinc-400 cursor-text pb-1 border-b-2 border-transparent hover:border-zinc-200 dark:hover:border-zinc-700 transition-colors min-h-[1.25rem]"
                    >
                      {description || <span className="text-zinc-300 dark:text-zinc-600">Form description (click to edit)</span>}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ─── ACTIVE STEP HEADER CARD (When multi-page form) ─── */}
            {pages.length > 1 && (
              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-violet-200/80 dark:border-violet-800/80 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Step {pages.findIndex(p => p.id === activePageId) + 1} of {pages.length} Details
                  </span>
                  <span className="text-xs text-zinc-400 font-medium">
                    {fields.filter(f => (f.pageId || 'page_1') === activePageId).length} questions in this step
                  </span>
                </div>
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder={`Step ${pages.findIndex(p => p.id === activePageId) + 1} Title (e.g. Professional Details)`}
                    value={pages.find(p => p.id === activePageId)?.title || ''}
                    onChange={(e) => updatePage(activePageId, 'title', e.target.value)}
                    className="w-full text-base font-bold text-zinc-900 dark:text-white bg-transparent border-b border-zinc-200 dark:border-zinc-700 focus:border-violet-500 focus:outline-none pb-1"
                  />
                  <input
                    type="text"
                    placeholder="Optional description or guidance for this step..."
                    value={pages.find(p => p.id === activePageId)?.description || ''}
                    onChange={(e) => updatePage(activePageId, 'description', e.target.value)}
                    className="w-full text-xs text-zinc-600 dark:text-zinc-400 bg-transparent border-b border-zinc-100 dark:border-zinc-800 focus:border-violet-500 focus:outline-none pb-1"
                  />
                </div>
              </div>
            )}

            {/* ─── FIELD CARDS (Inline Edit-in-Place with Hover Expansion) ────────────────────── */}
            {fields
              .map((field, originalIndex) => ({ field, originalIndex }))
              .filter(({ field }) => (field.pageId || 'page_1') === activePageId)
              .map(({ field, originalIndex }) => {
                const isActive = activeFieldIndex === originalIndex;
                const isHovered = hoveredFieldIndex === originalIndex;
                const isExpanded = isActive || isHovered;
                const isDragging = draggedIndex === originalIndex;
                const isOver = dragOverIndex === originalIndex;
                const isStructural = ['HEADING', 'DIVIDER', 'PARAGRAPH'].includes(field.type);

                return (
                  <div
                    key={originalIndex}
                    data-field-card
                    draggable
                    onDragStart={() => handleDragStart(originalIndex)}
                    onDragOver={(e) => handleDragOver(e, originalIndex)}
                    onDrop={() => handleDrop(originalIndex)}
                    onDragEnd={handleDragEnd}
                    onMouseEnter={() => setHoveredFieldIndex(originalIndex)}
                    onMouseLeave={() => setHoveredFieldIndex(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveFieldIndex(originalIndex);
                    }}
                    className={`relative bg-white dark:bg-zinc-900 rounded-2xl border transition-all duration-200 cursor-pointer group ${
                      isDragging ? 'opacity-40 scale-[0.98]' : ''
                    } ${isOver ? 'ring-2 ring-violet-500 ring-offset-2 dark:ring-offset-zinc-950' : ''} ${
                      isActive 
                        ? 'border-violet-500 shadow-lg shadow-violet-500/10' 
                        : isHovered
                          ? 'border-violet-300 dark:border-violet-700/80 shadow-md ring-1 ring-violet-500/20'
                          : 'border-zinc-200 dark:border-zinc-800 shadow-sm hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                    style={isActive ? { borderLeftWidth: '4px', borderLeftColor: accentColor } : isHovered ? { borderLeftWidth: '4px', borderLeftColor: `${accentColor}88` } : {}}
                  >
                    {/* Drag handle – centered horizontally at the top-middle of the field card */}
                    <div className="absolute top-1.5 left-1/2 -translate-x-1/2 z-10 cursor-grab active:cursor-grabbing select-none">
                      <div 
                        className={`p-1 rounded-md text-zinc-400 hover:text-violet-600 dark:hover:text-violet-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all ${
                          isExpanded || isDragging ? 'opacity-100' : 'opacity-30 group-hover:opacity-100'
                        }`}
                        title="Drag to reorder field"
                      >
                        <GripHorizontal className="w-5 h-3.5" />
                      </div>
                    </div>

                    <div className="p-5 pt-6">
                      {/* ── HEADING type ─────────────────── */}
                      {field.type === 'HEADING' && (
                        isActive ? (
                          <input
                            value={field.label}
                            onChange={(e) => updateField(originalIndex, 'label', e.target.value)}
                            placeholder="Section heading"
                            className="w-full text-base font-bold text-zinc-900 dark:text-white bg-transparent border-b-2 border-violet-500 focus:outline-none pb-1"
                            autoFocus
                          />
                        ) : (
                          <h3 className="text-base font-bold text-zinc-800 dark:text-zinc-200">{field.label || 'Section heading'}</h3>
                        )
                      )}

                      {/* ── DIVIDER type ─────────────────── */}
                      {field.type === 'DIVIDER' && <hr className="border-zinc-200 dark:border-zinc-700 my-1" />}

                      {/* ── PARAGRAPH type ───────────────── */}
                      {field.type === 'PARAGRAPH' && (
                        isActive ? (
                          <textarea
                            value={field.label}
                            onChange={(e) => updateField(originalIndex, 'label', e.target.value)}
                            placeholder="Paragraph text..."
                            rows={2}
                            className="w-full text-sm text-zinc-600 dark:text-zinc-400 bg-transparent border-b-2 border-violet-500 focus:outline-none pb-1 resize-none"
                            autoFocus
                          />
                        ) : (
                          <p className="text-sm text-zinc-500">{field.label || 'Paragraph text...'}</p>
                        )
                      )}

                      {/* ── INPUT field types ────────────── */}
                      {!isStructural && (
                        <div className="space-y-3">
                          {/* Field label – inline editable on click, nice label preview on hover */}
                          {isActive ? (
                            <div className="space-y-1">
                              <input
                                value={field.label}
                                onChange={(e) => updateField(originalIndex, 'label', e.target.value)}
                                placeholder="Question"
                                className="w-full text-sm font-semibold text-zinc-900 dark:text-white bg-transparent border-b-2 border-violet-500 focus:outline-none pb-1 placeholder:text-zinc-300"
                                autoFocus
                              />
                              {isMandatoryLeadField(field) && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                                  <Lock className="w-3 h-3" /> Mandatory for Lead Pipeline
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 flex-wrap">
                              <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">
                                {field.label || <span className="text-zinc-300">Question</span>}
                                {field.required && <span className="text-red-500 ml-0.5">*</span>}
                              </label>
                              {isMandatoryLeadField(field) && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                                  <Lock className="w-3 h-3" /> Mandatory for Lead Pipeline
                                </span>
                              )}
                            </div>
                          )}

                          {/* Field description / guidance */}
                          {isExpanded ? (
                            <input
                              value={field.description || ''}
                              onChange={(e) => updateField(originalIndex, 'description', e.target.value)}
                              placeholder="Add description or guidance for this field (optional)"
                              className="w-full text-xs text-zinc-500 bg-transparent border-b border-zinc-200 dark:border-zinc-700 focus:border-violet-500 focus:outline-none pb-1 placeholder:text-zinc-300"
                            />
                          ) : (
                            field.description && (
                              <p className="text-xs text-zinc-500 dark:text-zinc-400">{field.description}</p>
                            )
                          )}

                          {/* Input preview */}
                          {renderFieldPreview(field, originalIndex, isExpanded)}
                        </div>
                      )}

                      {/* ── FIELD TOOLBAR (Type, Page Assignment, Required, Delete) ── */}
                      {isExpanded && (
                        <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between flex-wrap gap-3 animate-in fade-in duration-150">
                          <div className="flex items-center gap-2 flex-wrap">
                            {/* Field type selector */}
                            <div className="w-44">
                              <CustomSelect
                                searchable={false}
                                value={field.type}
                                onChange={(val: any) => {
                                  const actual = val?.target?.value ?? String(val);
                                  updateField(originalIndex, 'type', actual);
                                  if (['SELECT', 'RADIO', 'CHECKBOX'].includes(actual) && (!field.options || !field.options.length)) {
                                    updateField(originalIndex, 'options', ['Option 1', 'Option 2']);
                                  }
                                }}
                                options={FIELD_TYPE_OPTIONS}
                              />
                            </div>

                            {/* Page assignment selector (if multiple pages exist) */}
                            {pages.length > 1 && (
                              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                <span className="text-[11px] text-zinc-400 font-medium">Page:</span>
                                <select
                                  value={field.pageId || 'page_1'}
                                  onChange={(e) => updateField(originalIndex, 'pageId', e.target.value)}
                                  className="text-xs px-2.5 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-800 dark:text-zinc-200 font-semibold"
                                  title="Move question to another page"
                                >
                                  {pages.map((p, pIdx) => (
                                    <option key={p.id} value={p.id}>
                                      Step {pIdx + 1}: {p.title || `Page ${pIdx + 1}`}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-3">
                            {/* Required toggle */}
                            {!isStructural && (
                              <label className={`flex items-center gap-2 select-none ${isMandatoryLeadField(field) ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`} title={isMandatoryLeadField(field) ? 'Mandatory for Lead Pipeline sync' : undefined}>
                                <span className="text-xs font-medium text-zinc-500">Required</span>
                                <div className="relative">
                                  <input 
                                    type="checkbox" 
                                    className="sr-only peer" 
                                    checked={isMandatoryLeadField(field) ? true : field.required} 
                                    disabled={isMandatoryLeadField(field)}
                                    onChange={(e) => updateField(originalIndex, 'required', e.target.checked)} 
                                  />
                                  <div className="w-8 h-[18px] bg-gray-200 dark:bg-zinc-700 rounded-full peer-checked:bg-violet-600 transition-colors" />
                                  <div className="absolute top-[2px] left-[2px] w-[14px] h-[14px] bg-white rounded-full shadow transition-transform peer-checked:translate-x-[14px]" />
                                </div>
                              </label>
                            )}

                            {/* Delete */}
                            {isMandatoryLeadField(field) ? (
                              <button 
                                type="button"
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  toast.error('This field is mandatory for Lead Pipeline sync and cannot be removed.'); 
                                }} 
                                className="p-1.5 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors cursor-not-allowed" 
                                title="Mandatory Lead Pipeline field (Cannot be removed)"
                              >
                                <Lock className="w-4 h-4" />
                              </button>
                            ) : (
                              <button onClick={(e) => { e.stopPropagation(); removeField(originalIndex); }} className="p-1.5 text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors" title="Delete field">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

            {/* ─── ADD FIELD BUTTON ───────────────────────────────────── */}
            <button 
              type="button"
              onClick={() => addField('TEXT')} 
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-white dark:bg-zinc-900 border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-violet-500 hover:bg-violet-50/50 dark:hover:bg-violet-950/30 rounded-2xl text-sm font-semibold text-violet-600 dark:text-violet-400 transition-all shadow-xs"
            >
              <Plus className="h-5 w-5" />
              <span>Add question to {pages.find(p => p.id === activePageId)?.title || 'current step'}</span>
            </button>

            {/* ─── SUBMIT BUTTON PREVIEW ──────────────────────────────── */}
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 flex items-center justify-between">
              {pages.length > 1 && (
                <span className="text-xs text-zinc-400 font-medium">
                  Page navigation buttons (Back / Next) will be rendered automatically on multi-step forms.
                </span>
              )}
              <button 
                type="button" 
                disabled 
                className="px-8 py-2.5 rounded-lg text-sm font-semibold text-white shadow-sm ml-auto"
                style={{ backgroundColor: accentColor, color: settings.buttonTextColor || '#ffffff' }}
              >
                {settings.submitButtonText || 'Submit Form'}
              </button>
            </div>

            {/* ─── FORM FOOTER CARD ──────────────────────────────────── */}
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden">
              {/* Footer Image */}
              <div className="relative group">
                {settings.footerImage ? (
                  <div className="relative">
                    <img src={settings.footerImage} alt="Form footer" className="w-full h-32 object-cover" draggable={false} />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                      <button onClick={() => footerFileRef.current?.click()} className="px-3 py-1.5 bg-white/90 text-zinc-800 text-xs font-semibold rounded-lg shadow-sm hover:bg-white transition-colors">Change</button>
                      <button onClick={() => setSettings(prev => ({ ...prev, footerImage: '' }))} className="px-3 py-1.5 bg-red-500/90 text-white text-xs font-semibold rounded-lg shadow-sm hover:bg-red-600 transition-colors">Remove</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => footerFileRef.current?.click()} className="w-full py-3 flex items-center justify-center gap-2 text-xs text-zinc-400 hover:text-zinc-600 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors border-b border-zinc-100 dark:border-zinc-800">
                    <ImageIcon className="w-4 h-4" />
                    <span>Add footer image</span>
                  </button>
                )}
                <input ref={footerFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleImageUpload(f, 'footer'); }} />
              </div>

              {/* Footer text */}
              <div className="p-4">
                <input
                  value={settings.footerText || ''}
                  onChange={(e) => setSettings(prev => ({ ...prev, footerText: e.target.value }))}
                  placeholder="Footer note (e.g. 'We respect your privacy')"
                  className="w-full text-center text-xs text-zinc-400 bg-transparent focus:outline-none focus:border-b focus:border-violet-500 placeholder:text-zinc-300"
                />
              </div>
            </div>

          </div>

          {/* ─── RIGHT SIDE DESIGN & THEME PANEL ───────────────────────── */}
          {showDesignPanel && (
            <div data-design-panel className="w-full lg:w-80 xl:w-88 shrink-0 lg:sticky lg:top-6 space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-5 space-y-5">
                {/* Panel Header */}
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 rounded-lg">
                      <Palette className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-white">Design & Theme</h3>
                      <p className="text-[10px] text-zinc-400">Live styling for form preview</p>
                    </div>
                  </div>
                  <button 
                    type="button"
                    onClick={() => setShowDesignPanel(false)}
                    className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
                    title="Collapse Panel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Theme / Primary Color */}
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Theme / Accent Color</label>
                  <div className="flex items-center gap-2 flex-wrap">
                    {PRESET_COLORS.map(color => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSettings(prev => ({ ...prev, buttonColor: color }))}
                        className={`w-6 h-6 rounded-full border-2 transition-all ${
                          settings.buttonColor === color ? 'border-zinc-900 dark:border-white scale-110 ring-2 ring-violet-500/30' : 'border-transparent hover:scale-105'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                    <input
                      type="color"
                      value={settings.buttonColor || '#4f46e5'}
                      onChange={(e) => setSettings(prev => ({ ...prev, buttonColor: e.target.value }))}
                      className="w-7 h-7 rounded-lg cursor-pointer bg-transparent border-none p-0"
                      title="Custom color"
                    />
                    <span className="text-[11px] font-mono text-zinc-500 ml-1">{settings.buttonColor}</span>
                  </div>
                </div>

                {/* Submit Button Settings */}
                <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Submit Button</label>
                  <div className="space-y-2">
                    <input
                      className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                      value={settings.submitButtonText || 'Submit Form'}
                      onChange={(e) => setSettings(prev => ({ ...prev, submitButtonText: e.target.value }))}
                      placeholder="e.g. Place Order, Submit"
                    />
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-zinc-500 text-[11px]">Button Text Color</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSettings(prev => ({ ...prev, buttonTextColor: '#ffffff' }))}
                          className={`px-2 py-0.5 text-[10px] font-bold rounded border ${settings.buttonTextColor === '#ffffff' || !settings.buttonTextColor ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-zinc-100 text-zinc-600 border-zinc-200'}`}
                        >
                          White
                        </button>
                        <button
                          type="button"
                          onClick={() => setSettings(prev => ({ ...prev, buttonTextColor: '#000000' }))}
                          className={`px-2 py-0.5 text-[10px] font-bold rounded border ${settings.buttonTextColor === '#000000' ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-zinc-100 text-zinc-600 border-zinc-200'}`}
                        >
                          Dark
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Banner Assets (Header & Footer) */}
                <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Header & Footer Banners</label>
                  
                  {/* Header Banner Row */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs p-2.5 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200 dark:border-zinc-700">
                      <div className="flex items-center gap-2 truncate">
                        <ImageIcon className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                        <span className="text-zinc-700 dark:text-zinc-300 truncate text-[11px] font-medium">
                          {settings.headerImage ? 'Header Banner' : 'No Header Banner'}
                        </span>
                      </div>
                      {settings.headerImage ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button type="button" onClick={() => headerFileRef.current?.click()} className="text-[10px] text-violet-600 dark:text-violet-400 hover:underline font-semibold">Change</button>
                          <span className="text-zinc-300">•</span>
                          <button type="button" onClick={() => setSettings(prev => ({ ...prev, headerImage: '' }))} className="text-[10px] text-red-500 hover:underline font-semibold">Remove</button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => headerFileRef.current?.click()} className="text-[10px] text-violet-600 dark:text-violet-400 hover:underline font-semibold shrink-0">Upload</button>
                      )}
                    </div>
                    {settings.headerImage && (
                      <div className="relative h-14 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700">
                        <img src={settings.headerImage} alt="Header Preview" className="w-full h-full object-cover" />
                      </div>
                    )}
                  </div>

                  {/* Footer Banner Row */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs p-2.5 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200 dark:border-zinc-700">
                      <div className="flex items-center gap-2 truncate">
                        <ImageIcon className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                        <span className="text-zinc-700 dark:text-zinc-300 truncate text-[11px] font-medium">
                          {settings.footerImage ? 'Footer Banner' : 'No Footer Banner'}
                        </span>
                      </div>
                      {settings.footerImage ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button type="button" onClick={() => footerFileRef.current?.click()} className="text-[10px] text-violet-600 dark:text-violet-400 hover:underline font-semibold">Change</button>
                          <span className="text-zinc-300">•</span>
                          <button type="button" onClick={() => setSettings(prev => ({ ...prev, footerImage: '' }))} className="text-[10px] text-red-500 hover:underline font-semibold">Remove</button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => footerFileRef.current?.click()} className="text-[10px] text-violet-600 dark:text-violet-400 hover:underline font-semibold shrink-0">Upload</button>
                      )}
                    </div>
                    {settings.footerImage && (
                      <div className="relative h-14 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700">
                        <img src={settings.footerImage} alt="Footer Preview" className="w-full h-full object-cover" />
                      </div>
                    )}
                  </div>

                  {/* Hidden inputs for uploads */}
                  <input ref={headerFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleImageUpload(f, 'header'); }} />
                  <input ref={footerFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleImageUpload(f, 'footer'); }} />
                  <input ref={bgFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleImageUpload(f, 'background'); }} />
                </div>

                {/* Page Background Styling */}
                <div className="space-y-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Page Background</label>
                  
                  {/* Background Type Toggle */}
                  <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSettings(prev => ({ ...prev, backgroundType: 'default' }))}
                      className={`py-1 text-[11px] font-semibold rounded-lg transition-all ${
                        settings.backgroundType === 'default' || !settings.backgroundType
                          ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs'
                          : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      Default
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettings(prev => ({ ...prev, backgroundType: 'color' }))}
                      className={`py-1 text-[11px] font-semibold rounded-lg transition-all ${
                        settings.backgroundType === 'color'
                          ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs'
                          : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      Color
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettings(prev => ({ ...prev, backgroundType: 'image' }))}
                      className={`py-1 text-[11px] font-semibold rounded-lg transition-all ${
                        settings.backgroundType === 'image'
                          ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs'
                          : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      Image
                    </button>
                  </div>

                  {/* Color settings */}
                  {settings.backgroundType === 'color' && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="color"
                        value={settings.backgroundColor || '#f8fafc'}
                        onChange={(e) => setSettings(prev => ({ ...prev, backgroundColor: e.target.value }))}
                        className="w-7 h-7 rounded-lg cursor-pointer bg-transparent border-none p-0"
                      />
                      <input
                        type="text"
                        value={settings.backgroundColor || '#f8fafc'}
                        onChange={(e) => setSettings(prev => ({ ...prev, backgroundColor: e.target.value }))}
                        className="flex-1 px-3 py-1.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-lg text-xs font-mono"
                      />
                    </div>
                  )}

                  {/* Image settings */}
                  {settings.backgroundType === 'image' && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between text-xs p-2 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200 dark:border-zinc-700">
                        <span className="text-zinc-600 dark:text-zinc-400 text-[11px] truncate">
                          {settings.backgroundImage ? 'Custom image loaded' : 'No image uploaded'}
                        </span>
                        {settings.backgroundImage ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button type="button" onClick={() => bgFileRef.current?.click()} className="text-[10px] text-violet-600 hover:underline font-semibold">Change</button>
                            <span className="text-zinc-300">•</span>
                            <button type="button" onClick={() => setSettings(prev => ({ ...prev, backgroundImage: '' }))} className="text-[10px] text-red-500 hover:underline font-semibold">Remove</button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => bgFileRef.current?.click()} className="text-[10px] text-violet-600 hover:underline font-semibold shrink-0">Upload</button>
                        )}
                      </div>
                      {settings.backgroundImage && (
                        <div className="relative h-14 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700">
                          <img src={settings.backgroundImage} alt="Background Preview" className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Note / Disclaimer */}
                <div className="space-y-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Footer Note / Disclaimer</label>
                  <input
                    className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                    value={settings.footerText || ''}
                    onChange={(e) => setSettings(prev => ({ ...prev, footerText: e.target.value }))}
                    placeholder="e.g. We respect your privacy"
                  />
                </div>

                {/* Post-Submission Experience */}
                <div className="space-y-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Post-Submission Experience</label>
                  <div className="space-y-2">
                    <div>
                      <span className="text-[10px] text-zinc-400 block mb-0.5">Success Message</span>
                      <input
                        className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                        value={settings.successMessage || ''}
                        onChange={(e) => setSettings(prev => ({ ...prev, successMessage: e.target.value }))}
                        placeholder="e.g. Thanks! We'll be in touch."
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block mb-0.5 font-medium">Redirect URL on Submit (Optional)</span>
                      <input
                        className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-violet-500 font-mono text-zinc-800 dark:text-zinc-200"
                        value={settings.redirectUrl || ''}
                        onChange={(e) => setSettings(prev => ({ ...prev, redirectUrl: e.target.value }))}
                        placeholder="https://yourwebsite.com/thank-you"
                      />
                      <p className="text-[10px] text-zinc-400 mt-0.5">
                        Redirects respondents automatically to your thank-you page or tracking link after submission.
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block mb-0.5 font-medium">Meta Pixel Event Name (Optional)</span>
                      <input
                        className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-violet-500 font-mono text-zinc-800 dark:text-zinc-200"
                        value={settings.pixelEventName || ''}
                        onChange={(e) => setSettings(prev => ({ ...prev, pixelEventName: e.target.value }))}
                        placeholder="Lead (Default), CompleteRegistration, etc."
                      />
                      <p className="text-[10px] text-zinc-400 mt-0.5">
                        Fires custom Meta Pixel tracking event on successful submission before redirect.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Contact Deduplication & Security Settings */}
                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none group p-2 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.disallowDuplicateSubmissions)}
                      onChange={(e) => setSettings(prev => ({ ...prev, disallowDuplicateSubmissions: e.target.checked }))}
                      className="mt-0.5 w-4 h-4 text-violet-600 rounded border-zinc-300 dark:border-zinc-700 focus:ring-violet-500 cursor-pointer"
                    />
                    <div className="space-y-0.5">
                      <span className="block text-xs font-bold text-zinc-800 dark:text-zinc-200 group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">
                        No multiple submission from the same contact information
                      </span>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
                        Block respondents from submitting more than once using the same phone number or email address.
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════════
          TAB 3: DEVELOPER API & SALES ENGINE (Hosted Forms Only)
          ══════════════════════════════════════════════════════════════════════════ */}
      {!isHeadless && activeTab === 'integrations' && (
        <div className="space-y-6">
          {/* Lead Pipeline & Sales Activity Engine Card */}
          <div className="bg-gradient-to-br from-amber-500/5 via-transparent to-transparent bg-white dark:bg-zinc-900 rounded-2xl border border-amber-500/30 dark:border-amber-500/20 shadow-sm p-6 space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-4 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded-xl"><Zap className="w-5 h-5" /></div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">Lead Pipeline & Sales Activity Engine <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200">Live Kanban Sync</span></h3>
                  <p className="text-xs text-zinc-500">Automatically push form respondents into your Lead Pipeline, tag with Form ID, and assign sales reps.</p>
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700">
                <input
                  type="checkbox"
                  checked={isHeadless ? (settings.isSalesActivity !== false && settings.salesSettings?.isSalesActivity !== false) : (formType === 'SALES_ACTIVITY')}
                  onChange={(e) => handleToggleSalesActivity(e.target.checked)}
                  className="w-4 h-4 text-amber-600 rounded border-zinc-300 focus:ring-amber-500"
                />
                <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Enable Lead Pipeline Engine</span>
              </label>
            </div>
            {(isHeadless ? (settings.isSalesActivity !== false && settings.salesSettings?.isSalesActivity !== false) : (formType === 'SALES_ACTIVITY')) ? (
              <div className="space-y-4 max-w-2xl">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Target Lead Pipeline Stage</label>
                  <CustomSelect
                    searchable={false}
                    className="w-full text-xs"
                    value={settings.salesSettings?.targetStage || 'Lead'}
                    onChange={(val: any) => {
                      const actual = val?.target?.value ?? String(val);
                      setSettings(prev => ({ ...prev, salesSettings: { ...(prev.salesSettings || {}), targetStage: actual } }));
                    }}
                    options={LEAD_PIPELINE_STAGES}
                  />
                  <p className="text-[11px] text-zinc-400 mt-1">New submissions will automatically enter your Lead Pipeline in this chosen stage.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Default Lead Value ($)</label>
                    <div className="relative">
                      <DollarSign className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-3 pointer-events-none" />
                      <input 
                        type="number" 
                        value={settings.salesSettings?.defaultDealValue ?? ''} 
                        onChange={(e) => setSettings(prev => ({ ...prev, salesSettings: { ...(prev.salesSettings || {}), defaultDealValue: Number(e.target.value) || 0 } }))} 
                        placeholder="e.g. 2500" 
                        className="w-full pl-8 pr-3 py-2 bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs" 
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Assign Sales Rep</label>
                    <CustomSelect
                      searchable={true}
                      className="w-full text-xs"
                      value={settings.salesSettings?.assignedSalesRepId || ''}
                      onChange={(val: any) => {
                        const actual = val?.target?.value ?? String(val);
                        setSettings(prev => ({ ...prev, salesSettings: { ...(prev.salesSettings || {}), assignedSalesRepId: actual } }));
                      }}
                      options={[
                        { label: 'Unassigned (Team Pool)', value: '' },
                        ...users.map(u => ({ label: u.name || u.email, value: u.id }))
                      ]}
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input 
                    type="checkbox" 
                    checked={settings.salesSettings?.autoCreateActivity !== false} 
                    onChange={(e) => setSettings(prev => ({ ...prev, salesSettings: { ...(prev.salesSettings || {}), autoCreateActivity: e.target.checked } }))} 
                    className="w-4 h-4 text-violet-600 rounded border-zinc-300" 
                  />
                  <span className="text-xs text-zinc-700 dark:text-zinc-300">Auto-create <strong>SalesActivity</strong> note in Lead timeline</span>
                </label>
              </div>
            ) : (
              <p className="text-xs text-zinc-500 italic py-2">Lead Pipeline engine is disabled. Submissions are stored as survey responses.</p>
            )}
          </div>

          {/* Meta Conversions API (Direct Server Push for High EMQ) */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex items-start gap-3">
                <div className="p-2.5 bg-primary-500/10 text-primary-600 dark:text-primary-400 rounded-xl border border-primary-500/20">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Meta Conversions API (Server Push)</h3>
                    <Link
                      href="/docs/meta-ads"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open Full Meta Ads & CAPI Integration Guide"
                      aria-label="Open Full Meta Ads & CAPI Integration Guide"
                      className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-primary-600 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                    >
                      <Info className="w-3 h-3" />
                    </Link>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full border ${
                        settings.metaCapi?.enabled
                          ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400 border-primary-500/25'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      {settings.metaCapi?.enabled ? 'Active · Graph v22.0' : 'Disabled'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">
                    Automatically hashes customer PII (Email, Phone, Name, City, State, ZIP, External ID) with SHA-256 and pushes server-side POST events to Meta alongside matching <code className="text-[11px] font-mono text-zinc-700 dark:text-zinc-300">event_id</code> Pixel deduplication.
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700">
                <input
                  type="checkbox"
                  checked={Boolean(settings.metaCapi?.enabled)}
                  onChange={(e) =>
                    setSettings(prev => ({
                      ...prev,
                      metaCapi: { ...(prev.metaCapi || {}), enabled: e.target.checked }
                    }))
                  }
                  className="w-4 h-4 rounded border-zinc-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {settings.metaCapi?.enabled ? 'CAPI Push Enabled' : 'Enable Server Push'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Meta Pixel / Dataset ID
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={settings.metaCapi?.pixelId || ''}
                  onChange={(e) =>
                    setSettings(prev => ({
                      ...prev,
                      metaCapi: { ...(prev.metaCapi || {}), pixelId: e.target.value.replace(/[^0-9]/g, '') }
                    }))
                  }
                  placeholder="e.g. 123456789012345"
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Conversions API Access Token
                  </label>
                  {settings.metaCapi?.hasAccessToken && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary-600 dark:text-primary-400">
                      <Lock className="w-3 h-3" /> Encrypted ({settings.metaCapi.accessTokenMasked || 'Stored'})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={settings.metaCapi?.accessToken || ''}
                    onChange={(e) =>
                      setSettings(prev => ({
                        ...prev,
                        metaCapi: {
                          ...(prev.metaCapi || {}),
                          accessToken: e.target.value,
                          clearAccessToken: false,
                        }
                      }))
                    }
                    placeholder={
                      settings.metaCapi?.hasAccessToken
                        ? `Stored (${settings.metaCapi.accessTokenMasked}) · paste to replace`
                        : 'EAAG... (encrypted AES-256-GCM at rest)'
                    }
                    className="flex-1 px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                  />
                  {settings.metaCapi?.hasAccessToken && (
                    <button
                      type="button"
                      onClick={() =>
                        setSettings(prev => ({
                          ...prev,
                          metaCapi: {
                            ...(prev.metaCapi || {}),
                            accessToken: '',
                            clearAccessToken: true,
                            hasAccessToken: false,
                            accessTokenMasked: '',
                          }
                        }))
                      }
                      className="px-2.5 py-2.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Server Event Name
                </label>
                <select
                  value={settings.metaCapi?.eventName || 'Lead'}
                  onChange={(e) =>
                    setSettings(prev => ({
                      ...prev,
                      metaCapi: { ...(prev.metaCapi || {}), eventName: e.target.value }
                    }))
                  }
                  className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-medium text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                >
                  <option value="Lead">Lead</option>
                  <option value="CompleteRegistration">CompleteRegistration</option>
                  <option value="Subscribe">Subscribe</option>
                  <option value="InitiateCheckout">InitiateCheckout</option>
                  <option value="Contact">Contact</option>
                </select>
                <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
                  Form submission events cannot confirm payment. Send Purchase only after a trusted payment confirmation.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Currency (ISO)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={settings.metaCapi?.currency || 'INR'}
                  onChange={(e) =>
                    setSettings(prev => ({
                      ...prev,
                      metaCapi: { ...(prev.metaCapi || {}), currency: e.target.value.toUpperCase() }
                    }))
                  }
                  placeholder="INR"
                  className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono uppercase text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Default Order Value
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={settings.metaCapi?.defaultValue ?? ''}
                  onChange={(e) =>
                    setSettings(prev => ({
                      ...prev,
                      metaCapi: {
                        ...(prev.metaCapi || {}),
                        defaultValue: e.target.value === '' ? undefined : Number(e.target.value),
                      }
                    }))
                  }
                  placeholder="e.g. 999"
                  className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Default Country / Phone Prefix
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={2}
                    value={settings.metaCapi?.defaultCountry || 'IN'}
                    onChange={(e) =>
                      setSettings(prev => ({
                        ...prev,
                        metaCapi: { ...(prev.metaCapi || {}), defaultCountry: e.target.value.toUpperCase() }
                      }))
                    }
                    placeholder="IN"
                    className="w-16 px-2.5 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono uppercase text-center text-zinc-900 dark:text-white"
                  />
                  <input
                    type="text"
                    maxLength={4}
                    value={settings.metaCapi?.defaultPhoneCountryCode || '91'}
                    onChange={(e) =>
                      setSettings(prev => ({
                        ...prev,
                        metaCapi: { ...(prev.metaCapi || {}), defaultPhoneCountryCode: e.target.value.replace(/[^0-9]/g, '') }
                      }))
                    }
                    placeholder="91"
                    className="flex-1 px-2.5 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Custom Value Field Key (Optional)
                </label>
                <input
                  type="text"
                  value={settings.metaCapi?.valueField || ''}
                  onChange={(e) =>
                    setSettings(prev => ({
                      ...prev,
                      metaCapi: { ...(prev.metaCapi || {}), valueField: e.target.value }
                    }))
                  }
                  placeholder="amount / total / budget"
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Order ID Field Key (Optional)
                </label>
                <input
                  type="text"
                  value={settings.metaCapi?.orderIdField || ''}
                  onChange={(e) =>
                    setSettings(prev => ({
                      ...prev,
                      metaCapi: { ...(prev.metaCapi || {}), orderIdField: e.target.value }
                    }))
                  }
                  placeholder="order_id / transaction_id"
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Meta Test Event Code (Verification Only)
                </label>
                <input
                  type="text"
                  value={settings.metaCapi?.testEventCode || ''}
                  onChange={(e) =>
                    setSettings(prev => ({
                      ...prev,
                      metaCapi: { ...(prev.metaCapi || {}), testEventCode: e.target.value.trim() }
                    }))
                  }
                  placeholder="e.g. TEST12345 (clear for live ads)"
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <p className="text-[11px] text-zinc-500">
                For highest Event Match Quality (9.0+), capture Email, Phone, Name, City/State/ZIP, and pass <code className="font-mono">fbclid</code> URL parameters.
              </p>
              <button
                type="button"
                onClick={handleTestMetaCapi}
                disabled={isTestingCapi}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold rounded-xl transition-all shadow-sm disabled:opacity-60 cursor-pointer"
              >
                {isTestingCapi ? (
                  <LogoLoader size={14} className="w-3.5 h-3.5 animate-spin text-white" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{isTestingCapi ? 'Sending to Meta...' : 'Send Test Event to Meta'}</span>
              </button>
            </div>

            {capiTestResult && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-2 ${
                  capiTestResult.success
                    ? 'bg-primary-500/5 border-primary-500/25 text-zinc-800 dark:text-zinc-200'
                    : 'bg-zinc-100 dark:bg-zinc-800/70 border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold flex items-center gap-1.5">
                    <CheckCircle className={`w-4 h-4 ${capiTestResult.success ? 'text-primary-600 dark:text-primary-400' : 'text-zinc-500'}`} />
                    {capiTestResult.success ? 'Meta Graph API Accepted Event' : 'Meta Graph API Rejected Event'}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">
                    HTTP {capiTestResult.httpStatus || 'ERR'} · {capiTestResult.latencyMs ?? 0}ms
                  </span>
                </div>
                {capiTestResult.error && (
                  <p className="text-[11px] text-zinc-700 dark:text-zinc-300 font-mono bg-white/80 dark:bg-zinc-900/80 p-2 rounded-lg border border-zinc-200 dark:border-zinc-700">
                    {capiTestResult.error}
                  </p>
                )}
                {capiTestResult.success && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono pt-1">
                    <div>
                      <span className="text-zinc-500 block font-sans">Events Received</span>
                      <strong>{capiTestResult.eventsReceived ?? 1}</strong>
                    </div>
                    <div>
                      <span className="text-zinc-500 block font-sans">Event ID (Dedup)</span>
                      <strong className="truncate block">{capiTestResult.eventId}</strong>
                    </div>
                    <div>
                      <span className="text-zinc-500 block font-sans">Meta Trace ID</span>
                      <strong className="truncate block">{capiTestResult.fbtraceId || 'Verified'}</strong>
                    </div>
                  </div>
                )}
                {capiTestResult.hashedKeysSent && capiTestResult.hashedKeysSent.length > 0 && (
                  <div className="pt-1 text-[11px] text-zinc-500">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">Match Signals Dispatched: </span>
                    <span className="font-mono">{capiTestResult.hashedKeysSent.join(', ')}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Gateway-neutral verified payment callback */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Verified Payment Callback</h3>
                <p className="text-xs text-zinc-500 mt-1 max-w-3xl">
                  Works with any gateway. Your server must verify the provider payment first, then sign this callback. The thank-you page or browser must never call it directly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => hasPaymentWebhookSecret ? setShowPaymentSecretConfirm(true) : handleRotatePaymentSecret()}
                disabled={isRotatingPaymentSecret}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl hover:bg-amber-100 transition-colors disabled:opacity-60"
              >
                {isRotatingPaymentSecret
                  ? <LogoLoader size={14} className="w-3.5 h-3.5 animate-spin" />
                  : <RefreshCw className="w-3.5 h-3.5" />}
                {hasPaymentWebhookSecret ? 'Rotate signing secret' : 'Generate signing secret'}
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Callback URL</label>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={`${getApiBase()}/api/public/forms/${encodeURIComponent(slug || formCode || formId)}/payment-confirmation`}
                  className="flex-1 px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-800 dark:text-zinc-200"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(`${getApiBase()}/api/public/forms/${encodeURIComponent(slug || formCode || formId)}/payment-confirmation`, 'Callback URL')}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-xl"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>
            </div>
            {paymentWebhookSecret ? (
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">One-time signing secret</label>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    type="password"
                    value={paymentWebhookSecret}
                    className="flex-1 px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-800 dark:text-zinc-200"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(paymentWebhookSecret, 'Signing secret')}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-xl"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                </div>
                <p className="mt-1 text-[10px] text-amber-700 dark:text-amber-300">
                  Store this only on your server. It is encrypted at rest and shown here only until you leave or reload this page.
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-zinc-500">
                {hasPaymentWebhookSecret
                  ? 'A secret is configured. It is never retrievable; rotate it to issue a new one.'
                  : 'Generate a secret to enable signed server-to-server payment confirmations.'}
              </p>
            )}
            <p className="text-[11px] text-zinc-500">
              Sign <code className="font-mono">timestamp + "." + exactRawJsonBody</code> with HMAC-SHA256 and send <code className="font-mono">X-TD-Payment-Timestamp</code> and <code className="font-mono">X-TD-Payment-Signature</code>. Signatures expire after five minutes.
            </p>
          </div>

          {/* API Key */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2"><div className="p-2 bg-violet-50 dark:bg-violet-950/60 text-violet-600 rounded-xl"><Key className="w-5 h-5" /></div><div><h3 className="text-sm font-bold text-zinc-900 dark:text-white">Form REST API Key</h3><p className="text-xs text-zinc-500">Use this key to fetch submissions from external apps.</p></div></div>
              <button onClick={() => setShowRegenerateConfirm(true)} disabled={isRegeneratingKey} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl hover:bg-amber-100 transition-colors">
                {isRegeneratingKey ? (
                  <LogoLoader size={14} className="w-3.5 h-3.5 animate-spin text-amber-700 dark:text-amber-400" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Regenerate</span>
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input readOnly value={apiKey || 'Generating key...'} className="flex-1 px-4 py-2.5 bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-800 dark:text-zinc-200" />
              <button onClick={() => copyToClipboard(apiKey, 'API Key')} className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-xl transition-all shadow-sm"><Copy className="w-3.5 h-3.5" /> Copy</button>
            </div>
          </div>

          {/* Code Snippets */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Developer REST API Docs</h3>
                  <Link
                    href="/docs/meta-ads"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open Meta Ads & CAPI Integration Guide"
                    aria-label="Open Meta Ads & CAPI Integration Guide"
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-primary-600 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                  >
                    <Info className="w-3 h-3" />
                  </Link>
                </div>
                <p className="text-xs text-zinc-500">Query form leads programmatically.</p>
              </div>
              <div className="flex gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg">{(['curl', 'javascript', 'python'] as const).map(lang => (<button key={lang} onClick={() => setCodeLang(lang)} className={`px-3 py-1 text-xs font-medium rounded-md uppercase transition-all ${codeLang === lang ? 'bg-white dark:bg-zinc-900 text-violet-600 shadow-xs font-bold' : 'text-zinc-500'}`}>{lang}</button>))}</div>
            </div>
            <div className="relative bg-zinc-950 rounded-xl p-4 border border-zinc-800 text-xs font-mono text-zinc-200 overflow-x-auto">
              {codeLang === 'curl' && <pre className="leading-relaxed">{`curl -X GET "${getApiBase()}/api/public/forms/${effectiveId}/api/submissions" \\\n  -H "X-API-Key: ${apiKey || 'fkey_YOUR_API_KEY'}"`}</pre>}
              {codeLang === 'javascript' && <pre className="leading-relaxed">{`const response = await fetch('${getApiBase()}/api/public/forms/${effectiveId}/api/submissions', {\n  headers: { 'X-API-Key': '${apiKey || 'fkey_YOUR_API_KEY'}' }\n});\nconst data = await response.json();\nconsole.log('Submissions:', data.submissions);`}</pre>}
              {codeLang === 'python' && <pre className="leading-relaxed">{`import requests\n\nurl = "${getApiBase()}/api/public/forms/${effectiveId}/api/submissions"\nheaders = {"X-API-Key": "${apiKey || 'fkey_YOUR_API_KEY'}"}\n\nresponse = requests.get(url, headers=headers)\nprint(response.json())`}</pre>}
            </div>
          </div>

          {/* Outbound Webhook */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Webhook className="w-5 h-5 text-violet-600" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Outbound Webhook</h3>
            </div>
            <p className="text-xs text-zinc-500">Push real-time lead payloads to Zapier, Make.com, n8n, or your custom CRM endpoints on every submission.</p>
            <input 
              className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono" 
              value={settings.webhookUrl || ''} 
              onChange={(e) => setSettings(prev => ({ ...prev, webhookUrl: e.target.value }))} 
              placeholder="https://hooks.zapier.com/hooks/catch/..." 
            />
          </div>

          {/* Embed Codes */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 space-y-4">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Embed Codes</h3>
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">JS Widget (Recommended)</label>
              <div className="flex items-center gap-2"><input readOnly value={jsEmbedCode} className="flex-1 px-3.5 py-2 bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono" /><button onClick={() => copyToClipboard(jsEmbedCode, 'JS Embed')} className="px-3 py-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 text-xs font-semibold rounded-xl">Copy</button></div>
            </div>
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Iframe Embed Code</label>
              <div className="flex items-center gap-2"><input readOnly value={iframeEmbedCode} className="flex-1 px-3.5 py-2 bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono" /><button onClick={() => copyToClipboard(iframeEmbedCode, 'Iframe Code')} className="px-3 py-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 text-xs font-semibold rounded-xl">Copy</button></div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════════
          TAB 4: SUBMISSIONS
          ══════════════════════════════════════════════════════════════════════════ */}
      {/* ══════════════════════════════════════════════════════════════════════════
          TAB 4: SUBMISSIONS & LEAD INTELLIGENCE
          ══════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'submissions' && (
        <LeadSubmissionsManager
          formId={effectiveId}
          formTitle={title || 'Untitled Form'}
          formCode={formCode || slug}
          viewsCount={viewsCount}
          conversionRate={conversionRate}
          submissions={submissions}
          onSubmissionsChange={(updated) => setSubmissions(updated)}
          onRefresh={async () => {
            const subResponse = await api.get(`/api/forms/${formId}/submissions`);
            setSubmissions(subResponse.data.data.submissions || []);
          }}
          accentColor={accentColor}
        />
      )}

      {/* Confirm Modal */}
      <ConfirmModal
        isOpen={showRegenerateConfirm}
        title="Regenerate Form API Key"
        message="Are you sure you want to regenerate this Form API Key? Any external system using the existing key will immediately lose access."
        confirmText="Regenerate Secret Key"
        cancelText="Keep Current Key"
        loading={isRegeneratingKey}
        variant="warning"
        onConfirm={handleConfirmRegenerateKey}
        onCancel={() => setShowRegenerateConfirm(false)}
      />

      <ConfirmModal
        isOpen={showPaymentSecretConfirm}
        title="Rotate Payment Signing Secret"
        message="The current secret will stop working immediately. Update your server configuration before sending another payment confirmation."
        confirmText="Rotate Secret"
        cancelText="Keep Current Secret"
        loading={isRotatingPaymentSecret}
        variant="warning"
        onConfirm={handleRotatePaymentSecret}
        onCancel={() => setShowPaymentSecretConfirm(false)}
      />

    </div>
  );
}
