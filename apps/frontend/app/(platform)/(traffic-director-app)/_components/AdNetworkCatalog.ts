export interface FrontendAdNetworkOption {
  id: string;
  label: string;
  channelName: string;
  category:
    | 'Social & Messaging'
    | 'Search & Performance'
    | 'Native Discovery'
    | 'Programmatic DSP & Retail'
    | 'Mobile, Video & CTV'
    | 'Push, Pop & Affiliate'
    | 'Owned & Multi-Channel';
  utmSource: string;
  utmMedium: string;
  utmCampaign?: string;
  utmId?: string;
  utmContent?: string;
  utmTerm?: string;
}

export const FRONTEND_AD_NETWORKS: FrontendAdNetworkOption[] = [
  { id: 'other', label: 'Other / Multi-Channel', channelName: 'Direct / Multi-Channel', category: 'Owned & Multi-Channel', utmSource: 'direct', utmMedium: 'referral' },
  // Social & Messaging
  { id: 'meta_ads', label: 'Meta / Facebook Ads', channelName: 'Meta Ads', category: 'Social & Messaging', utmSource: '{{site_source_name}}', utmMedium: 'paid_social', utmCampaign: '{{campaign.name}}', utmId: '{{campaign.id}}', utmContent: '{{ad.name}}', utmTerm: '{{adset.name}}' },
  { id: 'instagram_ads', label: 'Instagram Ads', channelName: 'Instagram', category: 'Social & Messaging', utmSource: 'instagram', utmMedium: 'paid_social', utmCampaign: '{{campaign.name}}', utmId: '{{campaign.id}}', utmContent: '{{ad.name}}', utmTerm: '{{adset.name}}' },
  { id: 'tiktok_ads', label: 'TikTok Ads', channelName: 'TikTok Ads', category: 'Social & Messaging', utmSource: 'tiktok', utmMedium: 'paid_social', utmCampaign: '__CAMPAIGN_NAME__', utmId: '__CAMPAIGN_ID__', utmContent: '__CID_NAME__', utmTerm: '__AID_NAME__' },
  { id: 'snapchat_ads', label: 'Snapchat Ads', channelName: 'Snapchat Ads', category: 'Social & Messaging', utmSource: 'snapchat', utmMedium: 'paid_social', utmCampaign: '{{campaign.name}}', utmId: '{{campaign.id}}', utmContent: '{{ad.name}}', utmTerm: '{{adSquad.name}}' },
  { id: 'linkedin_ads', label: 'LinkedIn Ads', channelName: 'LinkedIn Ads', category: 'Social & Messaging', utmSource: 'linkedin', utmMedium: 'paid_social', utmCampaign: '{{CAMPAIGN_NAME}}', utmId: '{{CAMPAIGN_ID}}', utmContent: '{{CREATIVE_ID}}' },
  { id: 'x_ads', label: 'X / Twitter Ads', channelName: 'X / Twitter Ads', category: 'Social & Messaging', utmSource: 'x_twitter', utmMedium: 'paid_social' },
  { id: 'pinterest_ads', label: 'Pinterest Ads', channelName: 'Pinterest Ads', category: 'Social & Messaging', utmSource: 'pinterest', utmMedium: 'paid_social', utmCampaign: '{campaignname}', utmId: '{campaignid}', utmContent: '{adid}', utmTerm: '{keyword}' },
  { id: 'reddit_ads', label: 'Reddit Ads', channelName: 'Reddit Ads', category: 'Social & Messaging', utmSource: 'reddit', utmMedium: 'paid_social', utmCampaign: '{{CAMPAIGN_ID}}', utmContent: '{{AD_ID}}', utmTerm: '{{ADGROUP_ID}}' },
  { id: 'quora_ads', label: 'Quora Ads', channelName: 'Quora Ads', category: 'Social & Messaging', utmSource: 'quora', utmMedium: 'cpc' },
  { id: 'telegram_ads', label: 'Telegram Ads / Channels', channelName: 'Telegram Ads', category: 'Social & Messaging', utmSource: 'telegram', utmMedium: 'paid_social' },
  { id: 'discord_ads', label: 'Discord / Communities', channelName: 'Discord', category: 'Social & Messaging', utmSource: 'discord', utmMedium: 'community' },
  { id: 'whatsapp_ads', label: 'WhatsApp Click-to-Chat / Broadcast', channelName: 'WhatsApp', category: 'Social & Messaging', utmSource: 'whatsapp', utmMedium: 'messaging' },
  // Search & Performance
  { id: 'google_ads', label: 'Google Ads (Search / PMax / Display)', channelName: 'Google Ads', category: 'Search & Performance', utmSource: 'google', utmMedium: 'cpc', utmCampaign: '{campaignid}', utmId: '{campaignid}', utmContent: '{creative}', utmTerm: '{keyword}' },
  { id: 'youtube_ads', label: 'YouTube Ads (Google Video)', channelName: 'YouTube Ads', category: 'Search & Performance', utmSource: 'youtube', utmMedium: 'video_cpc', utmCampaign: '{campaignid}', utmId: '{campaignid}', utmContent: '{creative}' },
  { id: 'microsoft_ads', label: 'Microsoft Advertising (Bing Ads)', channelName: 'Microsoft Ads', category: 'Search & Performance', utmSource: 'bing', utmMedium: 'cpc', utmCampaign: '{Campaign}', utmId: '{CampaignId}', utmContent: '{AdId}', utmTerm: '{Keyword}' },
  { id: 'apple_search_ads', label: 'Apple Search Ads', channelName: 'Apple Search Ads', category: 'Search & Performance', utmSource: 'apple_search_ads', utmMedium: 'cpc' },
  { id: 'yahoo_ads', label: 'Yahoo! Native & Search Ads', channelName: 'Yahoo Ads', category: 'Search & Performance', utmSource: 'yahoo', utmMedium: 'cpc' },
  { id: 'yandex_direct', label: 'Yandex Direct', channelName: 'Yandex Direct', category: 'Search & Performance', utmSource: 'yandex', utmMedium: 'cpc', utmCampaign: '{campaign_name}', utmId: '{campaign_id}', utmContent: '{ad_id}', utmTerm: '{keyword}' },
  { id: 'baidu_ads', label: 'Baidu Marketing', channelName: 'Baidu Ads', category: 'Search & Performance', utmSource: 'baidu', utmMedium: 'cpc' },
  { id: 'naver_ads', label: 'Naver Search & Performance Ads', channelName: 'Naver Ads', category: 'Search & Performance', utmSource: 'naver', utmMedium: 'cpc' },
  // Native Discovery
  { id: 'taboola', label: 'Taboola Native Ads', channelName: 'Taboola', category: 'Native Discovery', utmSource: 'taboola', utmMedium: 'native', utmCampaign: '{campaign_name}', utmId: '{campaign_id}', utmContent: '{campaign_item_id}', utmTerm: '{site}' },
  { id: 'outbrain', label: 'Outbrain Native Ads', channelName: 'Outbrain', category: 'Native Discovery', utmSource: 'outbrain', utmMedium: 'native', utmCampaign: '{{campaign_name}}', utmId: '{{campaign_id}}', utmContent: '{{ad_id}}', utmTerm: '{{publisher_name}}' },
  { id: 'mgid', label: 'MGID Native Ads', channelName: 'MGID', category: 'Native Discovery', utmSource: 'mgid', utmMedium: 'native', utmCampaign: '{campaign_id}', utmContent: '{teaser_id}', utmTerm: '{widget_id}' },
  { id: 'revcontent', label: 'Revcontent Native Ads', channelName: 'Revcontent', category: 'Native Discovery', utmSource: 'revcontent', utmMedium: 'native', utmCampaign: '{boost_id}', utmContent: '{content_id}', utmTerm: '{widget_id}' },
  { id: 'nativo', label: 'Nativo Sponsored Content', channelName: 'Nativo', category: 'Native Discovery', utmSource: 'nativo', utmMedium: 'native' },
  // Programmatic DSP & Retail
  { id: 'amazon_ads', label: 'Amazon Ads / DSP', channelName: 'Amazon Ads', category: 'Programmatic DSP & Retail', utmSource: 'amazon_ads', utmMedium: 'sponsored' },
  { id: 'google_dv360', label: 'Google Display & Video 360 (DV360)', channelName: 'DV360 DSP', category: 'Programmatic DSP & Retail', utmSource: 'dv360', utmMedium: 'programmatic' },
  { id: 'the_trade_desk', label: 'The Trade Desk (TTD DSP)', channelName: 'The Trade Desk', category: 'Programmatic DSP & Retail', utmSource: 'thetradedesk', utmMedium: 'programmatic' },
  { id: 'criteo', label: 'Criteo Commerce Media', channelName: 'Criteo', category: 'Programmatic DSP & Retail', utmSource: 'criteo', utmMedium: 'retargeting' },
  // Mobile, Video & CTV
  { id: 'applovin', label: 'AppLovin (AppDiscovery / MAX)', channelName: 'AppLovin', category: 'Mobile, Video & CTV', utmSource: 'applovin', utmMedium: 'in_app' },
  { id: 'unity_ads', label: 'Unity Ads', channelName: 'Unity Ads', category: 'Mobile, Video & CTV', utmSource: 'unity_ads', utmMedium: 'in_app' },
  { id: 'ironsource', label: 'ironSource (Unity LevelPlay)', channelName: 'ironSource', category: 'Mobile, Video & CTV', utmSource: 'ironsource', utmMedium: 'in_app' },
  { id: 'spotify_ads', label: 'Spotify Ad Studio', channelName: 'Spotify Ads', category: 'Mobile, Video & CTV', utmSource: 'spotify', utmMedium: 'audio_ad' },
  // Push, Pop & Affiliate
  { id: 'propellerads', label: 'PropellerAds (Push / Pop / Direct)', channelName: 'PropellerAds', category: 'Push, Pop & Affiliate', utmSource: 'propellerads', utmMedium: 'push', utmCampaign: '${CAMPAIGN_ID}', utmTerm: '${ZONEID}' },
  { id: 'zeropark', label: 'Zeropark (Domain / Push / Pop)', channelName: 'Zeropark', category: 'Push, Pop & Affiliate', utmSource: 'zeropark', utmMedium: 'redirect_pop', utmTerm: '{target}' },
  { id: 'exoclick', label: 'ExoClick (Display / Native / Pop)', channelName: 'ExoClick', category: 'Push, Pop & Affiliate', utmSource: 'exoclick', utmMedium: 'display', utmCampaign: '{campaign_id}', utmTerm: '{zone_id}' },
  { id: 'richads', label: 'RichAds (Push / Pops / Direct)', channelName: 'RichAds', category: 'Push, Pop & Affiliate', utmSource: 'richads', utmMedium: 'push' },
  { id: 'popads', label: 'PopAds', channelName: 'PopAds', category: 'Push, Pop & Affiliate', utmSource: 'popads', utmMedium: 'popunder' },
  { id: 'affiliate_s2s', label: 'Affiliate / CPA Networks (Keitaro / Binom / Voluum / RedTrack)', channelName: 'Affiliate / S2S', category: 'Push, Pop & Affiliate', utmSource: 'affiliate', utmMedium: 'affiliate_s2s', utmCampaign: '{offer_id}', utmContent: '{aff_id}', utmTerm: '{sub1}' },
  // Owned & Organic
  { id: 'email_crm', label: 'Email / SMS / CRM Flows', channelName: 'Email / CRM', category: 'Owned & Multi-Channel', utmSource: 'newsletter', utmMedium: 'email' },
  { id: 'influencer', label: 'Creator / Influencer Sponsorships', channelName: 'Influencer / Creator', category: 'Owned & Multi-Channel', utmSource: 'creator', utmMedium: 'sponsorship' },
  { id: 'organic_seo', label: 'Organic Search (Google / Bing / DuckDuckGo)', channelName: 'Organic Search', category: 'Owned & Multi-Channel', utmSource: 'organic', utmMedium: 'organic' },
];

export const AD_NETWORK_SELECT_OPTIONS = FRONTEND_AD_NETWORKS.map((net) => ({
  value: net.id,
  label: net.label,
  hint: net.category,
}));
