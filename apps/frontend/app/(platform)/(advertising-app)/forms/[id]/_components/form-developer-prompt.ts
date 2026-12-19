export interface DeveloperAssistantField {
  id?: string;
  label: string;
  type: string;
  required?: boolean;
  mapping?: string | null;
  options?: string[] | null;
}

export function buildFormSchemaSummary(fields: DeveloperAssistantField[]): string {
  if (!fields || fields.length === 0) {
    return '[] (No custom fields yet — seed them via PUT /api/schema first or configure in Form Builder)';
  }
  const normalized = fields
    .filter((f) => !['HEADING', 'PARAGRAPH', 'DIVIDER'].includes(String(f.type || '').toUpperCase()))
    .map((f) => ({
      mapping:
        f.mapping ||
        f.label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, ''),
      label: f.label,
      type: f.type,
      required: Boolean(f.required),
      ...(Array.isArray(f.options) && f.options.length > 0 ? { options: f.options } : {}),
    }));

  if (normalized.length === 0) {
    return '[] (No custom fields yet — seed them via PUT /api/schema first or configure in Form Builder)';
  }
  return JSON.stringify(normalized, null, 2);
}

export function buildFormSamplePayload(fields: DeveloperAssistantField[]): Record<string, any> {
  const obj: Record<string, any> = {};
  const inputFields = (fields || []).filter(
    (f) => !['HEADING', 'PARAGRAPH', 'DIVIDER'].includes(String(f.type || '').toUpperCase())
  );
  if (inputFields.length === 0) {
    obj.full_name = 'Aarav Sharma';
    obj.email = 'aarav@company.in';
    obj.phone = '+919876543210';
  } else {
    for (const f of inputFields.slice(0, 6)) {
      const key =
        f.mapping ||
        f.label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '');
      if (!key) continue;
      const t = String(f.type || '').toUpperCase();
      if (t === 'EMAIL' || key.includes('email')) obj[key] = 'aarav@company.in';
      else if (t === 'PHONE' || key.includes('phone')) obj[key] = '+919876543210';
      else if (t === 'NUMBER') obj[key] = 25000;
      else if (Array.isArray(f.options) && f.options.length > 0) obj[key] = f.options[0];
      else obj[key] = `Sample ${f.label}`;
    }
  }
  return {
    ...obj,
    _event_id: 'evt_unique_123',
  };
}

export function buildDeveloperAiPrompt(params: {
  mode: 'integrate' | 'terminal';
  apiBase: string;
  effectiveId: string;
  formTitle: string;
  fields: DeveloperAssistantField[];
  linkedProject?: {
    slug?: string;
    name?: string;
    masterPixelId?: string | null;
    googleConversionId?: string | null;
  } | null;
  pixelEventName?: string;
}): string {
  const { mode, apiBase, effectiveId, formTitle, fields, linkedProject, pixelEventName } = params;
  const targetSlug = effectiveId || 'YOUR_FORM_SLUG';
  const schemaSummary = buildFormSchemaSummary(fields);
  const sampleBody = buildFormSamplePayload(fields);
  const compactSample = JSON.stringify(sampleBody);
  const pixelNote = linkedProject?.slug
    ? `\nConnected Project Pixel Manager: "${linkedProject.name || linkedProject.slug}" (slug: "${linkedProject.slug}", event: "${pixelEventName || 'Lead'}")\nRecommended <head> Website Tag: <script src="${apiBase}/pixel/${linkedProject.slug}.js" async></script>\n`
    : '';

  if (mode === 'integrate') {
    return `Integrate 180 Forms into our app/website safely and cleanly.

Target Form: "${formTitle || '180 Form'}" (slug: "${targetSlug}")${pixelNote}
Public Submit Endpoint (Flat JSON or { "values": { ... } }):
  POST ${apiBase}/api/public/forms/${targetSlug}/submit
Headless Capture Alias:
  POST ${apiBase}/api/public/capture/${targetSlug}

Current Form Schema Fields:
${schemaSummary}

Requirements & Rules:
1. Build the frontend form matching the required fields above (mappings + types). Validate required fields and accept E.164 or 7-15 digit phone numbers (default country code IN/+91 unless user selects another).
2. Submit JSON to POST ${apiBase}/api/public/forms/${targetSlug}/submit with headers:
   - Content-Type: application/json
   - X-Idempotency-Key: unique UUID per submit attempt (or pass _event_id) so retries never duplicate leads.
3. Also read _fbp and _fbc cookies + URL ?fbclid= when present and pass them in the JSON body (_fbp, _fbc, fbclid) alongside eventSourceUrl: window.location.href for Meta CAPI EMQ attribution.
4. Handle HTTP 422 responses gracefully by displaying backend field-level errors (response.missingFields / response.invalidFields) next to inputs, and handle HTTP 200/201 success cleanly.
5. SECURITY RULE: NEVER place $FORM_API_KEY (fkey_...) or $TD_FORMS_API_KEY (td_live_...) in browser/frontend source code or commit real tokens to git (.env only)!
6. If our app needs new fields seeded before shipping, run ONLY from a developer terminal / server using env var FORM_API_KEY:
   PUT ${apiBase}/api/public/forms/${targetSlug}/api/schema
   Header: X-API-Key: $FORM_API_KEY
   Body: { "mode": "merge", "fields": [ { "label": "Company", "mapping": "company", "type": "TEXT", "required": true } ] }

Verification Step (run in terminal after wiring):
curl -X POST "${apiBase}/api/public/forms/${targetSlug}/submit" \\
  -H "Content-Type: application/json" \\
  -H "X-Idempotency-Key: verify_evt_001" \\
  -d '${compactSample}'

Expected HTTP 201 JSON Response:
{ "success": true, "data": { "message": "...", "submissionId": "<uuid>", "eventId": "verify_evt_001", "deduplicated": false, "pixelEventName": "${pixelEventName || 'Lead'}" } }`;
  }

  return `Create and seed a new 180 Forms endpoint from the terminal using scoped API keys.

Environment variables required (set in terminal or .env, NEVER commit or hardcode):
  export TD_FORMS_API_KEY="td_live_..."   # Needs scopes: forms:read, forms:write, forms:schema
  export TD_API_BASE="${apiBase}"

Step 1 — Create form + initial fields in one call:
curl -X POST "$TD_API_BASE/api/v1/developer/forms" \\
  -H "Authorization: Bearer $TD_FORMS_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "title": "${(formTitle || 'AI Integrated Lead Form').replace(/'/g, '')}",
    "formType": "HEADLESS_ENDPOINT",
    "fields": [
      { "label": "Full Name", "mapping": "full_name", "type": "TEXT", "required": true },
      { "label": "Email", "mapping": "email", "type": "EMAIL", "required": true },
      { "label": "Phone", "mapping": "phone", "type": "PHONE", "required": true },
      { "label": "Plan Tier", "mapping": "plan", "type": "SELECT", "options": ["Starter", "Growth", "Scale"], "required": false }
    ],
    "settings": {
      "allowAutoSchema": false,
      "allowedDomains": ["yourdomain.com"],
      "submitButtonText": "Submit Inquiry"
    }
  }'

Step 2 — Inspect or update existing form fields anytime (merge preserves existing leads, max 50 fields):
curl -X PUT "$TD_API_BASE/api/v1/developer/forms/${targetSlug}/schema" \\
  -H "Authorization: Bearer $TD_FORMS_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "mode": "merge",
    "fields": [
      { "label": "Budget", "mapping": "budget", "type": "NUMBER", "required": false }
    ]
  }'

Expected HTTP 201 JSON Response on Step 1:
{ "success": true, "data": { "form": { "id": "<uuid>", "slug": "<slug>", "apiKey": "fkey_...", "fields": [...] } } }

Allowed field types: TEXT, TEXTAREA, EMAIL, PHONE, NUMBER, URL, DATE, DATETIME, SELECT, RADIO, CHECKBOX, RATING.
Rules: Keep allowAutoSchema=false in production, never expose $TD_FORMS_API_KEY or $FORM_API_KEY to client browsers, and wire frontend submissions strictly to POST $TD_API_BASE/api/public/forms/<slug>/submit.`;
}

export function buildDeveloperCodeSnippet(params: {
  action: 'submit' | 'schema' | 'submissions';
  lang: 'curl' | 'javascript' | 'python';
  apiBase: string;
  effectiveId: string;
  fields: DeveloperAssistantField[];
}): string {
  const { action, lang, apiBase, effectiveId, fields } = params;
  const slugOrId = effectiveId || 'YOUR_FORM_SLUG';
  const sampleBody = buildFormSamplePayload(fields);
  const sampleJson = JSON.stringify(sampleBody, null, 2);

  if (action === 'submit') {
    if (lang === 'curl') {
      return `curl -X POST "${apiBase}/api/public/forms/${slugOrId}/submit" \\\n  -H "Content-Type: application/json" \\\n  -H "X-Idempotency-Key: evt_unique_123" \\\n  -d '${sampleJson}'`;
    }
    if (lang === 'javascript') {
      return `const res = await fetch('${apiBase}/api/public/forms/${slugOrId}/submit', {\n  method: 'POST',\n  headers: {\n    'Content-Type': 'application/json',\n    'X-Idempotency-Key': crypto.randomUUID(),\n  },\n  body: JSON.stringify(${sampleJson}),\n});\nconst data = await res.json();\nif (!res.ok) console.error('Validation errors:', data.missingFields, data.invalidFields);`;
    }
    return `import os, requests\n\nurl = "${apiBase}/api/public/forms/${slugOrId}/submit"\npayload = ${sampleJson}\nres = requests.post(url, json=payload, headers={"X-Idempotency-Key": "evt_unique_123"})\nprint(res.status_code, res.json())`;
  }

  if (action === 'schema') {
    const schemaBody = JSON.stringify(
      {
        mode: 'merge',
        fields: [
          { label: 'Full Name', mapping: 'full_name', type: 'TEXT', required: true },
          { label: 'Work Email', mapping: 'email', type: 'EMAIL', required: true },
          { label: 'WhatsApp / Phone', mapping: 'phone', type: 'PHONE', required: true },
        ],
      },
      null,
      2
    );
    if (lang === 'curl') {
      return `# Run from backend or developer terminal (never expose FORM_API_KEY in browser code)\ncurl -X PUT "${apiBase}/api/public/forms/${slugOrId}/api/schema" \\\n  -H "Content-Type: application/json" \\\n  -H "X-API-Key: $FORM_API_KEY" \\\n  -d '${schemaBody}'`;
    }
    if (lang === 'javascript') {
      return `// Node.js / Server-side ONLY\nconst res = await fetch('${apiBase}/api/public/forms/${slugOrId}/api/schema', {\n  method: 'PUT',\n  headers: {\n    'Content-Type': 'application/json',\n    'X-API-Key': process.env.FORM_API_KEY!,\n  },\n  body: JSON.stringify(${schemaBody}),\n});\nconsole.log(await res.json());`;
    }
    return `import os, requests\n\nurl = "${apiBase}/api/public/forms/${slugOrId}/api/schema"\nheaders = {"X-API-Key": os.environ["FORM_API_KEY"]}\nres = requests.put(url, headers=headers, json=${schemaBody})\nprint(res.json())`;
  }

  if (lang === 'curl') {
    return `curl -X GET "${apiBase}/api/public/forms/${slugOrId}/api/submissions" \\\n  -H "X-API-Key: $FORM_API_KEY"`;
  }
  if (lang === 'javascript') {
    return `// Node.js / Server-side ONLY\nconst response = await fetch('${apiBase}/api/public/forms/${slugOrId}/api/submissions', {\n  headers: { 'X-API-Key': process.env.FORM_API_KEY! }\n});\nconst data = await response.json();\nconsole.log('Submissions:', data.submissions);`;
  }
  return `import os, requests\n\nurl = "${apiBase}/api/public/forms/${slugOrId}/api/submissions"\nheaders = {"X-API-Key": os.environ["FORM_API_KEY"]}\n\nresponse = requests.get(url, headers=headers)\nprint(response.json())`;
}
