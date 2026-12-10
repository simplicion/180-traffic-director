-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" TIMESTAMP(3),
    "googleId" TEXT,
    "password" TEXT,
    "passwordHash" TEXT,
    "avatarUrl" TEXT DEFAULT '',
    "age" INTEGER,
    "isOnboarded" BOOLEAN NOT NULL DEFAULT false,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "isEmailVerified" BOOLEAN NOT NULL DEFAULT false,
    "isPhoneVerified" BOOLEAN NOT NULL DEFAULT false,
    "otpExpiresAt" TIMESTAMP(3),
    "role" TEXT NOT NULL DEFAULT 'admin',
    "designationId" TEXT,
    "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "image" TEXT,
    "photoUrl" TEXT,
    "bannerImage" TEXT,
    "phone" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "canViewActivity" BOOLEAN NOT NULL DEFAULT false,
    "otpCode" TEXT,
    "otpExpiry" TIMESTAMP(3),
    "username" TEXT,
    "headline" TEXT,
    "title" TEXT,
    "signatureImage" TEXT,
    "bio" TEXT,
    "city" TEXT,
    "country" TEXT,
    "address" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "socialLinks" JSONB,
    "highlights" JSONB DEFAULT '[]',
    "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "employeeId" TEXT,
    "department" TEXT,
    "position" TEXT,
    "joinDate" TIMESTAMP(3),
    "performanceScore" INTEGER NOT NULL DEFAULT 100,
    "salary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "leaveBalance" DOUBLE PRECISION NOT NULL DEFAULT 20,
    "emergencyContact" TEXT,
    "bankAccount" TEXT,
    "employmentType" TEXT,
    "workLocation" TEXT,
    "managerId" TEXT,
    "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
    "mfaSecret" TEXT,
    "isFirstLogin" BOOLEAN NOT NULL DEFAULT true,
    "apiKey" TEXT,
    "apiKeyEnabled" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DomainRegistry" (
    "id" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "userId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "sslStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "isApex" BOOLEAN NOT NULL DEFAULT false,
    "verificationData" JSONB DEFAULT '{}',
    "verifiedAt" TIMESTAMP(3),
    "lastCheckedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DomainRegistry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrafficLink" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "fallbackUrl" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "customDomain" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "totalClicks" INTEGER NOT NULL DEFAULT 0,
    "warmupUntil" TIMESTAMP(3),
    "rampUpEnabled" BOOLEAN NOT NULL DEFAULT false,
    "rampUpDurationHours" INTEGER NOT NULL DEFAULT 24,
    "shieldMode" TEXT NOT NULL DEFAULT 'server',
    "datacenterBlocked" BOOLEAN NOT NULL DEFAULT true,
    "safePageProxyMode" BOOLEAN NOT NULL DEFAULT false,
    "threatFeeds" JSONB,
    "customThreatList" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "reviewMode" BOOLEAN NOT NULL DEFAULT false,
    "safePageHtml" TEXT,
    "safePageLocalPath" TEXT,
    "safePageSourceMode" TEXT NOT NULL DEFAULT 'url',

    CONSTRAINT "TrafficLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrafficDirectorSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planTier" TEXT NOT NULL DEFAULT 'FREE',
    "maxLinks" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "oneEightySubId" TEXT,
    "amountCharged" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "couponApplied" TEXT,
    "discountAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "trialStartedAt" TIMESTAMP(3),
    "trialEndsAt" TIMESTAMP(3),
    "currentPeriodStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "currentPeriodEnd" TIMESTAMP(3),
    "nextBillingDate" TIMESTAMP(3),
    "autoRenew" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrafficDirectorSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrafficRule" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "destinationUrl" TEXT NOT NULL,
    "actionType" TEXT NOT NULL DEFAULT 'redirect_302',
    "conditions" JSONB NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 100,
    "matchCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrafficRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrafficLog" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "userId" TEXT,
    "ruleId" TEXT,
    "ipAddress" TEXT,
    "country" TEXT,
    "city" TEXT,
    "deviceType" TEXT,
    "os" TEXT,
    "browser" TEXT,
    "userAgent" TEXT,
    "referrer" TEXT,
    "isBot" BOOLEAN NOT NULL DEFAULT false,
    "botName" TEXT,
    "networkType" TEXT,
    "gpuRenderer" TEXT,
    "touchPoints" INTEGER,
    "batteryLevel" DOUBLE PRECISION,
    "isEmulated" BOOLEAN NOT NULL DEFAULT false,
    "destinationUrl" TEXT NOT NULL,
    "responseStatus" INTEGER NOT NULL DEFAULT 302,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "region" TEXT,
    "postalCode" TEXT,
    "timezone" TEXT,
    "clientTimezone" TEXT,
    "hasTimezoneDelta" BOOLEAN NOT NULL DEFAULT false,
    "language" TEXT,
    "referrerDomain" TEXT,
    "trafficChannel" TEXT,
    "clickId" TEXT,
    "clickIdType" TEXT,
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "utmContent" TEXT,
    "utmTerm" TEXT,
    "adId" TEXT,
    "adsetId" TEXT,
    "campaignId" TEXT,
    "queryParamsJson" JSONB,
    "isSpyService" BOOLEAN NOT NULL DEFAULT false,
    "spyServiceName" TEXT,
    "isVpn" BOOLEAN NOT NULL DEFAULT false,
    "vpnReason" TEXT,
    "isTor" BOOLEAN NOT NULL DEFAULT false,
    "isWebdriver" BOOLEAN NOT NULL DEFAULT false,
    "asn" TEXT,
    "asnOrg" TEXT,
    "isp" TEXT,
    "screenWidth" INTEGER,
    "screenHeight" INTEGER,
    "secFetchSite" TEXT,
    "isFallback" BOOLEAN NOT NULL DEFAULT true,
    "decision" TEXT NOT NULL DEFAULT 'safe',
    "actionType" TEXT,
    "matchedRuleName" TEXT,
    "threatReason" TEXT,
    "threatFeedMatched" TEXT,
    "integrationMethod" TEXT,
    "entryDomain" TEXT,
    "requestPath" TEXT,
    "visitorHash" TEXT,
    "isUnique" BOOLEAN NOT NULL DEFAULT true,
    "fraudScore" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TrafficLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrafficPixelConfig" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "activePlatform" TEXT NOT NULL DEFAULT 'both',
    "masterPixelId" TEXT,
    "backupPixelIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "capiTokenEnc" TEXT,
    "testEventCode" TEXT,
    "enableCapi" BOOLEAN NOT NULL DEFAULT true,
    "enableLdu" BOOLEAN NOT NULL DEFAULT false,
    "googleConversionId" TEXT,
    "googleConversionLabels" JSONB,
    "enableGoogleEnhancedConversions" BOOLEAN NOT NULL DEFAULT true,
    "enableGoogleConsentMode" BOOLEAN NOT NULL DEFAULT true,
    "googleDefaultConsent" TEXT NOT NULL DEFAULT 'granted',
    "fireOnBots" BOOLEAN NOT NULL DEFAULT false,
    "trackPageViews" BOOLEAN NOT NULL DEFAULT true,
    "trackOutbound" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrafficPixelConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrafficPixelEvent" (
    "id" TEXT NOT NULL,
    "configId" TEXT NOT NULL,
    "eventName" TEXT NOT NULL,
    "triggerType" TEXT NOT NULL,
    "selector" TEXT,
    "urlPattern" TEXT,
    "eventValueKey" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrafficPixelEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrafficPixelLog" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "userId" TEXT,
    "platform" TEXT NOT NULL DEFAULT 'meta',
    "pixelId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventName" TEXT NOT NULL,
    "deliverySource" TEXT NOT NULL,
    "browserFired" BOOLEAN NOT NULL DEFAULT false,
    "capiFired" BOOLEAN NOT NULL DEFAULT false,
    "capiStatus" TEXT,
    "capiLatencyMs" INTEGER,
    "isBotFiltered" BOOLEAN NOT NULL DEFAULT false,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "fbp" TEXT,
    "fbc" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrafficPixelLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Form" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "slug" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "formType" TEXT NOT NULL DEFAULT 'GENERAL_SURVEY',
    "formCode" TEXT,
    "apiKey" TEXT,
    "settings" JSONB DEFAULT '{}',
    "viewsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Form_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormField" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "placeholder" TEXT,
    "description" TEXT,
    "options" JSONB,
    "validation" JSONB,
    "order" INTEGER NOT NULL DEFAULT 0,
    "mapping" TEXT,

    CONSTRAINT "FormField_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormSubmission" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "userId" TEXT,
    "companyId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "referrer" TEXT,
    "leadId" TEXT,
    "clientId" TEXT,
    "eventId" TEXT,
    "fbp" TEXT,
    "fbc" TEXT,
    "eventSourceUrl" TEXT,
    "capiStatus" TEXT,
    "capiEventsReceived" INTEGER,
    "capiError" TEXT,
    "capiLatencyMs" INTEGER,

    CONSTRAINT "FormSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormSubmissionValue" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "value" TEXT,
    "fileUrl" TEXT,
    "fileName" TEXT,

    CONSTRAINT "FormSubmissionValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Website" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "customDomain" TEXT,
    "template" TEXT,
    "config" JSONB DEFAULT '{}',
    "publishedConfig" JSONB,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "owner" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "stats" JSONB DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Website_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pixel" (
    "id" TEXT NOT NULL,
    "websiteId" TEXT NOT NULL,
    "userId" TEXT,
    "companyId" TEXT,
    "provider" TEXT NOT NULL,
    "pixelId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pixel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebsiteFormSubmission" (
    "id" TEXT NOT NULL,
    "websiteId" TEXT NOT NULL,
    "userId" TEXT,
    "companyId" TEXT,
    "name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "message" TEXT,
    "data" JSONB,
    "status" TEXT NOT NULL DEFAULT 'new',
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WebsiteFormSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "DomainRegistry_domain_key" ON "DomainRegistry"("domain");

-- CreateIndex
CREATE INDEX "DomainRegistry_domain_idx" ON "DomainRegistry"("domain");

-- CreateIndex
CREATE INDEX "DomainRegistry_domain_type_idx" ON "DomainRegistry"("domain", "type");

-- CreateIndex
CREATE INDEX "DomainRegistry_userId_idx" ON "DomainRegistry"("userId");

-- CreateIndex
CREATE INDEX "DomainRegistry_type_targetId_idx" ON "DomainRegistry"("type", "targetId");

-- CreateIndex
CREATE UNIQUE INDEX "TrafficLink_slug_key" ON "TrafficLink"("slug");

-- CreateIndex
CREATE INDEX "TrafficLink_userId_idx" ON "TrafficLink"("userId");

-- CreateIndex
CREATE INDEX "TrafficLink_slug_idx" ON "TrafficLink"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "TrafficDirectorSubscription_userId_key" ON "TrafficDirectorSubscription"("userId");

-- CreateIndex
CREATE INDEX "TrafficDirectorSubscription_userId_status_idx" ON "TrafficDirectorSubscription"("userId", "status");

-- CreateIndex
CREATE INDEX "TrafficRule_linkId_idx" ON "TrafficRule"("linkId");

-- CreateIndex
CREATE INDEX "TrafficRule_linkId_isActive_priority_idx" ON "TrafficRule"("linkId", "isActive", "priority");

-- CreateIndex
CREATE INDEX "TrafficRule_priority_idx" ON "TrafficRule"("priority");

-- CreateIndex
CREATE INDEX "TrafficRule_userId_idx" ON "TrafficRule"("userId");

-- CreateIndex
CREATE INDEX "TrafficLog_linkId_timestamp_idx" ON "TrafficLog"("linkId", "timestamp");

-- CreateIndex
CREATE INDEX "TrafficLog_linkId_visitorHash_timestamp_idx" ON "TrafficLog"("linkId", "visitorHash", "timestamp");

-- CreateIndex
CREATE INDEX "TrafficLog_linkId_trafficChannel_idx" ON "TrafficLog"("linkId", "trafficChannel");

-- CreateIndex
CREATE INDEX "TrafficLog_linkId_decision_idx" ON "TrafficLog"("linkId", "decision");

-- CreateIndex
CREATE INDEX "TrafficLog_linkId_country_timestamp_idx" ON "TrafficLog"("linkId", "country", "timestamp");

-- CreateIndex
CREATE INDEX "TrafficLog_linkId_asn_timestamp_idx" ON "TrafficLog"("linkId", "asn", "timestamp");

-- CreateIndex
CREATE INDEX "TrafficLog_linkId_integrationMethod_timestamp_idx" ON "TrafficLog"("linkId", "integrationMethod", "timestamp");

-- CreateIndex
CREATE INDEX "TrafficLog_linkId_isUnique_timestamp_idx" ON "TrafficLog"("linkId", "isUnique", "timestamp");

-- CreateIndex
CREATE INDEX "TrafficLog_timestamp_idx" ON "TrafficLog"("timestamp");

-- CreateIndex
CREATE INDEX "TrafficLog_userId_idx" ON "TrafficLog"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TrafficPixelConfig_linkId_key" ON "TrafficPixelConfig"("linkId");

-- CreateIndex
CREATE INDEX "TrafficPixelConfig_linkId_idx" ON "TrafficPixelConfig"("linkId");

-- CreateIndex
CREATE INDEX "TrafficPixelConfig_userId_idx" ON "TrafficPixelConfig"("userId");

-- CreateIndex
CREATE INDEX "TrafficPixelEvent_configId_idx" ON "TrafficPixelEvent"("configId");

-- CreateIndex
CREATE INDEX "TrafficPixelLog_linkId_timestamp_idx" ON "TrafficPixelLog"("linkId", "timestamp");

-- CreateIndex
CREATE INDEX "TrafficPixelLog_linkId_eventName_timestamp_idx" ON "TrafficPixelLog"("linkId", "eventName", "timestamp");

-- CreateIndex
CREATE INDEX "TrafficPixelLog_eventId_idx" ON "TrafficPixelLog"("eventId");

-- CreateIndex
CREATE INDEX "TrafficPixelLog_userId_idx" ON "TrafficPixelLog"("userId");

-- CreateIndex
CREATE INDEX "TrafficPixelLog_platform_idx" ON "TrafficPixelLog"("platform");

-- CreateIndex
CREATE UNIQUE INDEX "Form_slug_key" ON "Form"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Form_apiKey_key" ON "Form"("apiKey");

-- CreateIndex
CREATE INDEX "Form_userId_idx" ON "Form"("userId");

-- CreateIndex
CREATE INDEX "Form_userId_createdAt_idx" ON "Form"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Form_apiKey_idx" ON "Form"("apiKey");

-- CreateIndex
CREATE INDEX "Form_formType_idx" ON "Form"("formType");

-- CreateIndex
CREATE INDEX "FormField_formId_idx" ON "FormField"("formId");

-- CreateIndex
CREATE INDEX "FormSubmission_formId_idx" ON "FormSubmission"("formId");

-- CreateIndex
CREATE INDEX "FormSubmission_userId_idx" ON "FormSubmission"("userId");

-- CreateIndex
CREATE INDEX "FormSubmission_eventId_idx" ON "FormSubmission"("eventId");

-- CreateIndex
CREATE INDEX "FormSubmissionValue_submissionId_idx" ON "FormSubmissionValue"("submissionId");

-- CreateIndex
CREATE INDEX "FormSubmissionValue_fieldId_idx" ON "FormSubmissionValue"("fieldId");

-- CreateIndex
CREATE UNIQUE INDEX "Website_slug_key" ON "Website"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Website_customDomain_key" ON "Website"("customDomain");

-- CreateIndex
CREATE INDEX "Website_userId_idx" ON "Website"("userId");

-- CreateIndex
CREATE INDEX "Website_userId_createdAt_idx" ON "Website"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Pixel_websiteId_idx" ON "Pixel"("websiteId");

-- CreateIndex
CREATE INDEX "Pixel_userId_idx" ON "Pixel"("userId");

-- CreateIndex
CREATE INDEX "WebsiteFormSubmission_websiteId_idx" ON "WebsiteFormSubmission"("websiteId");

-- CreateIndex
CREATE INDEX "WebsiteFormSubmission_userId_idx" ON "WebsiteFormSubmission"("userId");

-- AddForeignKey
ALTER TABLE "TrafficLink" ADD CONSTRAINT "TrafficLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrafficDirectorSubscription" ADD CONSTRAINT "TrafficDirectorSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrafficRule" ADD CONSTRAINT "TrafficRule_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "TrafficLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrafficLog" ADD CONSTRAINT "TrafficLog_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "TrafficLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrafficPixelConfig" ADD CONSTRAINT "TrafficPixelConfig_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "TrafficLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrafficPixelEvent" ADD CONSTRAINT "TrafficPixelEvent_configId_fkey" FOREIGN KEY ("configId") REFERENCES "TrafficPixelConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrafficPixelLog" ADD CONSTRAINT "TrafficPixelLog_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "TrafficLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Form" ADD CONSTRAINT "Form_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormField" ADD CONSTRAINT "FormField_formId_fkey" FOREIGN KEY ("formId") REFERENCES "Form"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormSubmission" ADD CONSTRAINT "FormSubmission_formId_fkey" FOREIGN KEY ("formId") REFERENCES "Form"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormSubmissionValue" ADD CONSTRAINT "FormSubmissionValue_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "FormField"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormSubmissionValue" ADD CONSTRAINT "FormSubmissionValue_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "FormSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Website" ADD CONSTRAINT "Website_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pixel" ADD CONSTRAINT "Pixel_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebsiteFormSubmission" ADD CONSTRAINT "WebsiteFormSubmission_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;
