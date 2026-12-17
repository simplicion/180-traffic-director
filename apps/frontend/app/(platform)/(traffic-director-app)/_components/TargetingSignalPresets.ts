export interface PresetOption {
  value: string;
  label: string;
  hint?: string;
  badge?: string;
  meta?: Record<string, string>;
}

export const CONDITION_TYPE_OPTIONS = [
  // Geographic & Location
  { value: 'geo_country', label: 'Country (ISO 3166-1 — 250 Countries)', group: 'Geographic' },
  { value: 'geo_region', label: 'State / Region / Province (4,963+ Regions)', group: 'Geographic' },
  { value: 'geo_city', label: 'City Name (148,038+ Global Cities)', group: 'Geographic' },
  { value: 'geo_postal_code', label: 'Postal / PIN / ZIP Code', group: 'Geographic' },
  { value: 'geo_timezone', label: 'Visitor Timezone (418 IANA Zones)', group: 'Geographic' },

  // Device, OS & Hardware
  { value: 'device_type', label: 'Device Category (Mobile/Desktop/Tablet)', group: 'Device & Hardware' },
  { value: 'device_brand', label: 'Device Brand / OEM (100+ Brands)', group: 'Device & Hardware' },
  { value: 'os', label: 'Operating System (45+ OS & Versions)', group: 'Device & Hardware' },
  { value: 'browser', label: 'Browser & In-App Webviews (150+ Agents)', group: 'Device & Hardware' },
  { value: 'sec_ch_ua', label: 'Client Hints (Sec-CH-UA)', group: 'Device & Hardware' },
  { value: 'gpu_renderer', label: 'Hardware GPU (WebGL Engine)', group: 'Device & Hardware' },
  { value: 'touch_support', label: 'Touchscreen Hardware Presence', group: 'Device & Hardware' },
  { value: 'battery_valid', label: 'Battery Level Health Check', group: 'Device & Hardware' },

  // Security, Bot & Network
  { value: 'bot_status', label: 'Bot / Human Classification', group: 'Security & Network' },
  { value: 'network_type', label: 'Network Type (Residential/Datacenter/Cellular)', group: 'Security & Network' },
  { value: 'connection_type', label: 'Connection Type (12 Types: Fiber/Cable/4G/Satellite)', group: 'Security & Network' },
  { value: 'isp_provider', label: 'ISP & Telecom Carrier (Jio/Airtel/Verizon/AT&T)', group: 'Security & Network' },
  { value: 'spy_service', label: 'Spy Service Detector (AdPlexity/SpyOver/Anstrex)', group: 'Security & Network' },
  { value: 'vpn_status', label: 'VPN / Proxy / Tor Anonymizer', group: 'Security & Network' },
  { value: 'threat_list', label: 'Threat & Blacklist Intelligence', group: 'Security & Network' },
  { value: 'timezone_delta', label: 'Geo-Timezone Anomaly (IP vs Device Clock)', group: 'Security & Network' },
  { value: 'asn_provider', label: 'Cloud Hosting ASN (AWS/Meta/GCP/Azure)', group: 'Security & Network' },
  { value: 'fraud_score', label: 'Fraud Risk Score (0-100)', group: 'Security & Network' },
  { value: 'sec_fetch_site', label: 'Sec-Fetch-Site (Ad Click vs Direct)', group: 'Security & Network' },
  { value: 'ip_address', label: 'IP Address or CIDR Subnet', group: 'Security & Network' },
  { value: 'ip_clicks_1m', label: 'Per-IP Clicks (Last 1 Min Velocity)', group: 'Security & Network' },
  { value: 'ip_clicks_24h', label: 'Per-IP Clicks (Last 24h Cap)', group: 'Security & Network' },
  { value: 'subnet_clicks_1m', label: 'Subnet (/24 or /64) Burst Clicks (1 Min)', group: 'Security & Network' },

  // Traffic Source & Context
  { value: 'traffic_channel', label: 'Traffic Channel (Meta/IG/Google/TikTok)', group: 'Traffic Source' },
  { value: 'click_id', label: 'Ad Click ID (fbclid/gclid/ttclid/msclkid)', group: 'Traffic Source' },
  { value: 'referrer_domain', label: 'Referrer Domain (l.facebook.com/google.com)', group: 'Traffic Source' },
  { value: 'referrer', label: 'HTTP Referrer (Full URL)', group: 'Traffic Source' },
  { value: 'utm_source', label: 'UTM Source (utm_source)', group: 'Traffic Source' },
  { value: 'utm_medium', label: 'UTM Medium (utm_medium)', group: 'Traffic Source' },
  { value: 'utm_campaign', label: 'UTM Campaign (utm_campaign)', group: 'Traffic Source' },
  { value: 'utm_content', label: 'UTM Content (utm_content)', group: 'Traffic Source' },
  { value: 'utm_term', label: 'UTM Term (utm_term)', group: 'Traffic Source' },
  { value: 'utm_id', label: 'UTM Campaign ID (utm_id)', group: 'Traffic Source' },
  { value: 'custom_utm', label: 'Custom UTM / Tracking Key (Any Key)', group: 'Traffic Source' },
  { value: 'language', label: 'Browser Language (185+ ISO/BCP-47)', group: 'Traffic Source' },
  { value: 'query_param', label: 'URL Query Parameter (Custom Key)', group: 'Traffic Source' },
  { value: 'header', label: 'Custom HTTP Request Header', group: 'Traffic Source' },
  { value: 'time_range', label: 'Day / Time Schedule Targeting', group: 'Traffic Source' },
];

export const OPERATOR_OPTIONS = [
  { value: 'equals', label: 'Equals (Exact Match)' },
  { value: 'not_equals', label: 'Does Not Equal' },
  { value: 'in', label: 'In List (Comma-separated, Range, or Wildcard)' },
  { value: 'not_in', label: 'Not In List' },
  { value: 'less_than', label: 'Less Than or Equal (<=)' },
  { value: 'greater_than', label: 'Greater Than or Equal (>=)' },
  { value: 'between', label: 'Between Range (e.g. 0-25 or 110001-110099)' },
  { value: 'starts_with', label: 'Starts With (Prefix)' },
  { value: 'contains', label: 'Contains Substring' },
  { value: 'not_contains', label: 'Does Not Contain' },
  { value: 'exists', label: 'Exists (Present / Non-Empty)' },
  { value: 'not_exists', label: 'Does Not Exist (Missing / Empty)' },
  { value: 'regex', label: 'Regular Expression Match' },
];

export const TARGET_VALUE_PRESETS: Record<string, PresetOption[]> = {
  geo_country: [
    { value: 'US', label: 'United States (US)', badge: 'Tier 1' },
    { value: 'IN', label: 'India (IN)', badge: 'High Volume' },
    { value: 'GB', label: 'United Kingdom (GB)', badge: 'Tier 1' },
    { value: 'CA', label: 'Canada (CA)', badge: 'Tier 1' },
    { value: 'AU', label: 'Australia (AU)', badge: 'Tier 1' },
    { value: 'AE', label: 'United Arab Emirates (AE)', badge: 'MENA' },
    { value: 'SA', label: 'Saudi Arabia (SA)', badge: 'MENA' },
    { value: 'SG', label: 'Singapore (SG)', badge: 'Tier 1 APAC' },
    { value: 'DE', label: 'Germany (DE)', badge: 'Tier 1 EU' },
    { value: 'FR', label: 'France (FR)', badge: 'Tier 1 EU' },
    { value: 'IT', label: 'Italy (IT)' },
    { value: 'ES', label: 'Spain (ES)' },
    { value: 'NL', label: 'Netherlands (NL)' },
    { value: 'BR', label: 'Brazil (BR)', badge: 'LATAM' },
    { value: 'MX', label: 'Mexico (MX)', badge: 'LATAM' },
    { value: 'JP', label: 'Japan (JP)' },
    { value: 'KR', label: 'South Korea (KR)' },
    { value: 'NZ', label: 'New Zealand (NZ)' },
    { value: 'IE', label: 'Ireland (Meta Review Hub)', badge: 'Review Hub' },
    { value: 'SE', label: 'Sweden (SE)' },
    { value: 'NO', label: 'Norway (NO)' },
    { value: 'DK', label: 'Denmark (DK)' },
    { value: 'CH', label: 'Switzerland (CH)' },
    { value: 'AT', label: 'Austria (AT)' },
    { value: 'ZA', label: 'South Africa (ZA)' },
    { value: 'PH', label: 'Philippines (PH)' },
    { value: 'ID', label: 'Indonesia (ID)' },
    { value: 'VN', label: 'Vietnam (VN)' },
    { value: 'TH', label: 'Thailand (TH)' },
    { value: 'MY', label: 'Malaysia (MY)' },
  ],

  geo_region: [
    // Indian States & Union Territories
    { value: 'DL', label: 'DL - Delhi NCR', badge: 'India Metro' },
    { value: 'MH', label: 'MH - Maharashtra (Mumbai, Pune)', badge: 'India Metro' },
    { value: 'KA', label: 'KA - Karnataka (Bangalore)', badge: 'India Tech' },
    { value: 'TG', label: 'TG - Telangana (Hyderabad)', badge: 'India Tech' },
    { value: 'TN', label: 'TN - Tamil Nadu (Chennai)', badge: 'India South' },
    { value: 'UP', label: 'UP - Uttar Pradesh (Noida, Lucknow)', badge: 'India North' },
    { value: 'GJ', label: 'GJ - Gujarat (Ahmedabad, Surat)', badge: 'India West' },
    { value: 'WB', label: 'WB - West Bengal (Kolkata)', badge: 'India East' },
    { value: 'HR', label: 'HR - Haryana (Gurgaon, Faridabad)', badge: 'India Metro' },
    { value: 'PB', label: 'PB - Punjab (Chandigarh)', badge: 'India North' },
    { value: 'RJ', label: 'RJ - Rajasthan (Jaipur)', badge: 'India North' },
    { value: 'KL', label: 'KL - Kerala (Kochi, Trivandrum)', badge: 'India South' },
    // US Major States
    { value: 'CA', label: 'CA - California', badge: 'US West' },
    { value: 'TX', label: 'TX - Texas', badge: 'US South' },
    { value: 'NY', label: 'NY - New York', badge: 'US East' },
    { value: 'FL', label: 'FL - Florida', badge: 'US East' },
    { value: 'IL', label: 'IL - Illinois (Chicago)', badge: 'US Midwest' },
    { value: 'PA', label: 'PA - Pennsylvania', badge: 'US East' },
    { value: 'OH', label: 'OH - Ohio', badge: 'US Midwest' },
    { value: 'GA', label: 'GA - Georgia (Atlanta)', badge: 'US South' },
    { value: 'NC', label: 'NC - North Carolina', badge: 'US East' },
    { value: 'MI', label: 'MI - Michigan', badge: 'US Midwest' },
    // Global Regions
    { value: 'ENG', label: 'ENG - England (London, Manchester)', badge: 'UK' },
    { value: 'SCT', label: 'SCT - Scotland (Edinburgh, Glasgow)', badge: 'UK' },
    { value: 'ON', label: 'ON - Ontario (Toronto)', badge: 'Canada' },
    { value: 'BC', label: 'BC - British Columbia (Vancouver)', badge: 'Canada' },
    { value: 'NSW', label: 'NSW - New South Wales (Sydney)', badge: 'Australia' },
    { value: 'VIC', label: 'VIC - Victoria (Melbourne)', badge: 'Australia' },
  ],

  geo_city: [
    // Top Indian Cities
    { value: 'Mumbai', label: 'Mumbai (IN)', badge: 'Tier 1 Metro' },
    { value: 'Delhi', label: 'Delhi / New Delhi (IN)', badge: 'Capital' },
    { value: 'Bangalore', label: 'Bangalore / Bengaluru (IN)', badge: 'Silicon Valley' },
    { value: 'Hyderabad', label: 'Hyderabad (IN)', badge: 'Tech Hub' },
    { value: 'Chennai', label: 'Chennai (IN)', badge: 'Tier 1 Metro' },
    { value: 'Kolkata', label: 'Kolkata (IN)', badge: 'Tier 1 Metro' },
    { value: 'Pune', label: 'Pune (IN)', badge: 'Tech Hub' },
    { value: 'Ahmedabad', label: 'Ahmedabad (IN)', badge: 'Commercial' },
    { value: 'Gurgaon', label: 'Gurgaon / Gurugram (IN)', badge: 'NCR Tech' },
    { value: 'Noida', label: 'Noida (IN)', badge: 'NCR Tech' },
    { value: 'Jaipur', label: 'Jaipur (IN)' },
    { value: 'Chandigarh', label: 'Chandigarh (IN)' },
    { value: 'Kochi', label: 'Kochi / Cochin (IN)' },
    // Global Hubs
    { value: 'New York', label: 'New York (US)', badge: 'Global Metro' },
    { value: 'Los Angeles', label: 'Los Angeles (US)', badge: 'Global Metro' },
    { value: 'Chicago', label: 'Chicago (US)' },
    { value: 'Houston', label: 'Houston (US)' },
    { value: 'London', label: 'London (GB)', badge: 'Global Metro' },
    { value: 'Manchester', label: 'Manchester (GB)' },
    { value: 'Toronto', label: 'Toronto (CA)' },
    { value: 'Sydney', label: 'Sydney (AU)' },
    { value: 'Melbourne', label: 'Melbourne (AU)' },
    { value: 'Dubai', label: 'Dubai (AE)', badge: 'MENA Hub' },
    { value: 'Singapore', label: 'Singapore (SG)', badge: 'APAC Hub' },
    { value: 'Berlin', label: 'Berlin (DE)' },
    { value: 'Paris', label: 'Paris (FR)' },
    { value: 'Tokyo', label: 'Tokyo (JP)' },
  ],

  geo_postal_code: [
    // Popular Indian PIN Codes
    { value: '110001', label: '110001 - Connaught Place / Central Delhi', badge: 'Delhi CBD' },
    { value: '400001', label: '400001 - Fort / South Mumbai', badge: 'Mumbai CBD' },
    { value: '560001', label: '560001 - MG Road / Bangalore CBD', badge: 'Bangalore CBD' },
    { value: '500081', label: '500081 - HITEC City / Cyberabad / Hyderabad', badge: 'Hyderabad IT' },
    { value: '600001', label: '600001 - Chennai Central / George Town', badge: 'Chennai CBD' },
    { value: '700001', label: '700001 - BBD Bagh / Kolkata Central', badge: 'Kolkata CBD' },
    { value: '411001', label: '411001 - Pune Central / Camp', badge: 'Pune CBD' },
    { value: '380001', label: '380001 - Ahmedabad Central', badge: 'Ahmedabad' },
    // US Major ZIP Codes
    { value: '90210', label: '90210 - Beverly Hills / Los Angeles, CA', badge: 'High Income' },
    { value: '10001', label: '10001 - Manhattan / New York, NY', badge: 'NYC CBD' },
    { value: '30301', label: '30301 - Atlanta, GA', badge: 'Atlanta' },
    { value: '60601', label: '60601 - Chicago Loop, IL', badge: 'Chicago' },
    { value: '75201', label: '75201 - Dallas Downtown, TX', badge: 'Dallas' },
    { value: '94102', label: '94102 - San Francisco, CA', badge: 'SF Tech' },
    // UK Postcodes
    { value: 'SW1A', label: 'SW1A - Westminster / Central London', badge: 'London CBD' },
    { value: 'EC1A', label: 'EC1A - City of London (Financial Hub)', badge: 'Finance' },
    { value: 'M1', label: 'M1 - Manchester Central', badge: 'Manchester' },
  ],

  geo_timezone: [
    { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST +5:30)', badge: 'India Standard Time' },
    { value: 'America/New_York', label: 'America/New_York (EST / EDT)', badge: 'US Eastern' },
    { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PST / PDT)', badge: 'US Pacific' },
    { value: 'America/Chicago', label: 'America/Chicago (CST / CDT)', badge: 'US Central' },
    { value: 'Europe/London', label: 'Europe/London (GMT / BST)', badge: 'UK Time' },
    { value: 'Europe/Berlin', label: 'Europe/Berlin (CET / CEST)', badge: 'Central Europe' },
    { value: 'Europe/Paris', label: 'Europe/Paris (CET / CEST)', badge: 'Western Europe' },
    { value: 'Asia/Dubai', label: 'Asia/Dubai (GST +4:00)', badge: 'Gulf Standard Time' },
    { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT +8:00)', badge: 'Singapore Time' },
    { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST +9:00)', badge: 'Japan Time' },
    { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST +10:00)', badge: 'Australia East' },
    { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  ],

  device_type: [
    { value: 'mobile', label: 'Mobile (Smartphones - iPhone & Android)', badge: 'High Value' },
    { value: 'desktop', label: 'Desktop (Mac, Windows, Linux)' },
    { value: 'tablet', label: 'Tablet (iPad, Galaxy Tab)' },
    { value: 'smarttv', label: 'Smart TV & Console' },
    { value: 'bot', label: 'Bot / Automated Headless' },
  ],

  os: [
    { value: 'ios', label: 'Apple iOS (iPhone & iPad)' },
    { value: 'android', label: 'Google Android' },
    { value: 'macos', label: 'Apple macOS' },
    { value: 'windows', label: 'Microsoft Windows (10 / 11)' },
    { value: 'linux', label: 'Linux' },
    { value: 'chromeos', label: 'ChromeOS' },
  ],

  browser: [
    { value: 'chrome', label: 'Google Chrome' },
    { value: 'safari', label: 'Apple Safari' },
    { value: 'instagram', label: 'Instagram In-App Browser', badge: 'Social Ad' },
    { value: 'tiktok', label: 'TikTok In-App Browser', badge: 'Social Ad' },
    { value: 'facebook', label: 'Facebook / Messenger In-App', badge: 'Social Ad' },
    { value: 'snapchat', label: 'Snapchat In-App Browser', badge: 'Social Ad' },
    { value: 'in_app_webview', label: 'Generic In-App WebView (All Social Networks)', badge: 'In-App' },
    { value: 'firefox', label: 'Mozilla Firefox' },
    { value: 'edge', label: 'Microsoft Edge' },
    { value: 'samsungbrowser', label: 'Samsung Internet' },
    { value: 'brave', label: 'Brave Browser' },
    { value: 'opera', label: 'Opera' },
  ],

  referrer: [
    { value: 'instagram.com', label: 'Instagram (instagram.com)', badge: 'Ad Platform' },
    { value: 'tiktok.com', label: 'TikTok (tiktok.com)', badge: 'Ad Platform' },
    { value: 'facebook.com', label: 'Facebook (facebook.com)', badge: 'Ad Platform' },
    { value: 'google.com', label: 'Google (google.com / Google Ads)', badge: 'Search' },
    { value: 'youtube.com', label: 'YouTube (youtube.com)' },
    { value: 'twitter.com', label: 'X / Twitter (twitter.com / x.com)' },
    { value: 'snapchat.com', label: 'Snapchat (snapchat.com)' },
    { value: 'pinterest.com', label: 'Pinterest (pinterest.com)' },
    { value: 'bing.com', label: 'Microsoft Bing (bing.com)' },
    { value: 'direct', label: 'Direct Traffic (No Referrer Header)' },
  ],

  sec_ch_ua: [
    { value: '?1', label: 'Verified Mobile Device (?1)', badge: 'Authentic' },
    { value: '?0', label: 'Verified Desktop Device (?0)' },
    { value: 'Chromium', label: 'Chromium Engine' },
    { value: 'Google Chrome', label: 'Google Chrome Browser' },
    { value: 'Mobile Safari', label: 'Mobile Safari WebKit' },
    { value: 'HeadlessChrome', label: 'Headless Chrome (Bot Signature)', badge: 'Bot' },
  ],

  gpu_renderer: [
    { value: 'apple', label: 'Apple Metal / GPU (Real iPhone / Mac)', badge: 'Real User' },
    { value: 'adreno', label: 'Qualcomm Adreno (Real Android)', badge: 'Real User' },
    { value: 'mali', label: 'ARM Mali (Real Android)', badge: 'Real User' },
    { value: 'nvidia', label: 'NVIDIA GeForce / RTX (Real PC)' },
    { value: 'amd', label: 'AMD Radeon (Real PC)' },
    { value: 'intel', label: 'Intel Iris / UHD Graphics' },
    { value: 'powervr', label: 'PowerVR Graphics' },
    { value: 'swiftshader', label: 'Google SwiftShader (Virtual Cloud Reviewer)', badge: 'Bot Detected' },
    { value: 'llvmpipe', label: 'Mesa LLVMpipe (Linux Server Headless)', badge: 'Bot Detected' },
    { value: 'mesa', label: 'Mesa Software Rasterizer', badge: 'Bot Detected' },
  ],

  network_type: [
    { value: 'residential', label: 'Residential ISP (Home Broadband / Fiber)', badge: 'Safe' },
    { value: 'cellular', label: 'Mobile Cellular (4G / 5G Carrier)', badge: 'Safe' },
    { value: 'datacenter', label: 'Cloud Datacenter (AWS/GCP/Meta/Azure)', badge: 'Bot Traffic' },
    { value: 'vpn', label: 'Commercial VPN / Anonymous Proxy' },
  ],

  connection_type: [
    { value: 'residential', label: 'Residential Broadband (Home ISP / FTTH)', badge: 'Clean' },
    { value: 'fiber', label: 'Fiber Optic (FTTH / GPON)', badge: 'Clean' },
    { value: 'cable', label: 'Cable Broadband (DOCSIS)', badge: 'Clean' },
    { value: 'dsl', label: 'DSL / Copper Broadband', badge: 'Clean' },
    { value: 'cellular', label: 'Mobile Cellular Carrier (4G/5G)', badge: 'High Trust' },
    { value: 'corporate', label: 'Corporate / Enterprise Network', badge: 'Business' },
    { value: 'education', label: 'University / Educational Network', badge: 'Academic' },
    { value: 'datacenter', label: 'Cloud Datacenter / Hosting', badge: 'Automated Risk' },
    { value: 'satellite', label: 'Satellite Broadband (Starlink / Viasat)', badge: 'Satellite' },
    { value: 'vpn', label: 'Commercial VPN / Proxy Tunnel', badge: 'Masked' },
    { value: 'tor', label: 'Tor Anonymity Exit Node', badge: 'High Risk' },
    { value: 'unknown', label: 'Unknown / Unclassified', badge: 'Unverified' },
  ],

  device_brand: [
    { value: 'Apple', label: 'Apple (iPhone / iPad / Mac)', badge: 'Tier 1' },
    { value: 'Samsung', label: 'Samsung (Galaxy Series)' },
    { value: 'Google', label: 'Google (Pixel / Chromebook)' },
    { value: 'Xiaomi', label: 'Xiaomi' },
    { value: 'Redmi', label: 'Redmi (Xiaomi)' },
    { value: 'POCO', label: 'POCO (Xiaomi)' },
    { value: 'OnePlus', label: 'OnePlus' },
    { value: 'Vivo', label: 'Vivo' },
    { value: 'Oppo', label: 'Oppo' },
    { value: 'Realme', label: 'Realme' },
    { value: 'Motorola', label: 'Motorola' },
    { value: 'Nothing', label: 'Nothing Phone' },
    { value: 'Huawei', label: 'Huawei' },
    { value: 'Honor', label: 'Honor' },
    { value: 'Sony', label: 'Sony Xperia' },
    { value: 'Asus', label: 'ASUS / ROG' },
  ],

  isp_provider: [
    { value: 'Jio', label: 'Reliance Jio Infocomm (IN)', badge: 'Top 4G/5G' },
    { value: 'Airtel', label: 'Bharti Airtel (IN/Africa)', badge: 'Major Carrier' },
    { value: 'Vodafone', label: 'Vodafone Idea / Vi (IN/EU)', badge: 'Major Carrier' },
    { value: 'Comcast', label: 'Comcast Cable / Xfinity (US)', badge: 'Top US Broadband' },
    { value: 'Verizon', label: 'Verizon Wireless / Fios (US)', badge: 'Top US Carrier' },
    { value: 'AT&T', label: 'AT&T Internet Services (US)', badge: 'Top US Carrier' },
    { value: 'Charter', label: 'Charter Spectrum (US)', badge: 'Top US Broadband' },
    { value: 'T-Mobile', label: 'T-Mobile / Deutsche Telekom (US/EU)', badge: 'Major 5G' },
    { value: 'Orange', label: 'Orange SA (FR/EU)', badge: 'Top EU Carrier' },
    { value: 'BT', label: 'BT Group / EE (UK)', badge: 'Top UK Carrier' },
    { value: 'Virgin', label: 'Virgin Media (UK)', badge: 'Top UK Broadband' },
    { value: 'Telstra', label: 'Telstra Corporation (AU)', badge: 'Top AU Carrier' },
    { value: 'Rogers', label: 'Rogers Communications (CA)', badge: 'Top CA Carrier' },
    { value: 'Bell', label: 'Bell Canada (CA)', badge: 'Top CA Carrier' },
  ],

  spy_service: [
    { value: 'clean', label: 'Clean Traffic (Not a Spy Service)', badge: 'Recommended' },
    { value: 'spy_detected', label: 'Any Ad Spy Intelligence Scraper', badge: 'Block' },
    { value: 'AdPlexity', label: 'AdPlexity Intelligence Crawler', badge: 'Ad Spy' },
    { value: 'SpyOver', label: 'SpyOver Native & Push Monitor', badge: 'Ad Spy' },
    { value: 'Anstrex', label: 'Anstrex Push/Native Scraper', badge: 'Ad Spy' },
    { value: 'Dropispy', label: 'Dropispy Social Ad Scraper', badge: 'Ad Spy' },
    { value: 'BigSpy', label: 'BigSpy Multi-Platform Monitor', badge: 'Ad Spy' },
  ],

  vpn_status: [
    { value: 'clean', label: 'Clean Residential / Mobile (No VPN)', badge: 'Safe' },
    { value: 'vpn', label: 'Commercial or Residential VPN Detected', badge: 'VPN' },
    { value: 'tor', label: 'Tor Anonymity Network Exit Node', badge: 'High Risk' },
  ],

  threat_list: [
    { value: 'clean', label: 'Clean Visitor (Passed Global Threat Feeds)', badge: 'Safe' },
    { value: 'threat_detected', label: 'Blacklisted IP / Threat Detected', badge: 'Threat' },
  ],

  timezone_delta: [
    { value: 'match', label: 'Clock Synchronized (Browser TZ == IP Geo)', badge: 'Authentic' },
    { value: 'mismatch', label: 'Timezone Mismatch (Spoofed Location / Geo-VPN)', badge: 'Suspicious' },
  ],

  asn_provider: [
    { value: 'META', label: 'Meta Platforms (ASN 32934, 63293 - Ad Review Team)', badge: 'Meta Reviewer' },
    { value: 'BYTEDANCE', label: 'ByteDance / TikTok (ASN 138699 - Ad QA)', badge: 'TikTok Reviewer' },
    { value: 'AWS', label: 'Amazon Web Services (ASN 16509, 14618)' },
    { value: 'GOOGLE_CLOUD', label: 'Google Cloud (ASN 15169, 396982)' },
    { value: 'AZURE', label: 'Microsoft Azure (ASN 8075, 8068)' },
    { value: 'DIGITALOCEAN', label: 'DigitalOcean (ASN 14061)' },
    { value: 'HETZNER', label: 'Hetzner Online (ASN 24940, 213230)' },
    { value: 'OVH', label: 'OVHcloud (ASN 16276)' },
    { value: 'ORACLE', label: 'Oracle Cloud (ASN 31898)' },
    { value: 'CLOUDFLARE', label: 'Cloudflare (ASN 13335)' },
  ],

  bot_status: [
    { value: 'human', label: 'Real Human Visitor', badge: 'Target' },
    { value: 'bot', label: 'Known Bot / Crawler / Ad QA Engine', badge: 'Block' },
  ],

  touch_support: [
    { value: 'true', label: 'Touch Screen Present (Real Mobile/Tablet)', badge: 'Authentic' },
    { value: 'false', label: 'No Touch Points (Desktop or Emulated Bot)' },
  ],

  battery_valid: [
    { value: 'true', label: 'Realistic Battery (< 100% or Discharging)', badge: 'Real Device' },
    { value: 'false', label: 'Static 100% Charging (Cloud Emulators & Scrapers)' },
  ],

  language: [
    { value: 'en', label: 'English (en)' },
    { value: 'hi', label: 'Hindi (hi)', badge: 'India' },
    { value: 'es', label: 'Spanish (es)' },
    { value: 'fr', label: 'French (fr)' },
    { value: 'de', label: 'German (de)' },
    { value: 'pt', label: 'Portuguese (pt)' },
    { value: 'it', label: 'Italian (it)' },
    { value: 'ar', label: 'Arabic (ar)' },
    { value: 'zh', label: 'Chinese (zh)' },
    { value: 'ja', label: 'Japanese (ja)' },
    { value: 'ru', label: 'Russian (ru)' },
  ],

  time_range: [
    { value: 'Mon-Sun 09:00-22:00 Asia/Kolkata', label: 'India Ad Peak (09:00-22:00 IST)', badge: 'IST' },
    { value: 'Mon-Fri 09:00-18:00 America/New_York', label: 'US Business Hours (09:00-18:00 EST)', badge: 'EST' },
    { value: 'weekend', label: 'Weekend (Saturday & Sunday UTC)' },
    { value: 'weekday', label: 'Weekday (Monday to Friday UTC)' },
    { value: 'morning', label: 'Morning Hours (06:00 - 12:00 UTC)' },
    { value: 'afternoon', label: 'Afternoon Hours (12:00 - 18:00 UTC)' },
    { value: 'evening', label: 'Evening Peak (18:00 - 23:59 UTC)' },
    { value: 'night', label: 'Late Night (00:00 - 06:00 UTC)' },
  ],

  traffic_channel: [
    { value: 'Meta Ads', label: 'Meta Ads (Facebook Paid / fbclid)', badge: 'Paid Social' },
    { value: 'Instagram', label: 'Instagram (IG In-App / l.instagram.com)', badge: 'Paid Social' },
    { value: 'Google Ads', label: 'Google Ads (gclid / wbraid / gbraid)', badge: 'Paid Search' },
    { value: 'YouTube Ads', label: 'YouTube Ads (Google Video)', badge: 'Video' },
    { value: 'TikTok Ads', label: 'TikTok Ads (ttclid / TikTok In-App)', badge: 'Paid Social' },
    { value: 'Snapchat Ads', label: 'Snapchat Ads (scid)', badge: 'Paid Social' },
    { value: 'LinkedIn Ads', label: 'LinkedIn Ads (li_fat_id)', badge: 'B2B Social' },
    { value: 'X / Twitter Ads', label: 'X / Twitter Ads (twclid)', badge: 'Paid Social' },
    { value: 'Pinterest Ads', label: 'Pinterest Ads (epik)', badge: 'Paid Social' },
    { value: 'Reddit Ads', label: 'Reddit Ads (rdt_cid)', badge: 'Paid Social' },
    { value: 'Microsoft Ads', label: 'Microsoft / Bing Ads (msclkid)', badge: 'Paid Search' },
    { value: 'Taboola', label: 'Taboola Native Ads (tblci)', badge: 'Native' },
    { value: 'Outbrain', label: 'Outbrain Native Ads (ob_click_id)', badge: 'Native' },
    { value: 'MGID', label: 'MGID Native Ads (mgclid)', badge: 'Native' },
    { value: 'Revcontent', label: 'Revcontent Native Ads', badge: 'Native' },
    { value: 'Amazon Ads', label: 'Amazon Ads / DSP', badge: 'Retail' },
    { value: 'Apple Search Ads', label: 'Apple Search Ads', badge: 'Mobile Search' },
    { value: 'Yandex Direct', label: 'Yandex Direct (yclid)', badge: 'Paid Search' },
    { value: 'PropellerAds', label: 'PropellerAds (Push / Pop)', badge: 'Push / Pop' },
    { value: 'Zeropark', label: 'Zeropark (Redirect / Pop)', badge: 'Push / Pop' },
    { value: 'ExoClick', label: 'ExoClick (Display / Pop)', badge: 'Display / Pop' },
    { value: 'Affiliate / S2S', label: 'Affiliate / CPA Network (click_id / subid)', badge: 'Affiliate' },
    { value: 'Organic Search', label: 'Organic Search (Google / Bing / DDG)', badge: 'Organic' },
    { value: 'Direct / Dark Social', label: 'Direct / Dark Social (No Referrer)', badge: 'Direct' },
    { value: 'Referral', label: 'External Referral Website' },
  ],

  click_id: [
    { value: 'any', label: 'Any Verified Ad Click ID (fbclid / gclid / ttclid / msclkid)', badge: 'Recommended' },
    { value: 'fbclid', label: 'Meta Click ID (fbclid)', badge: 'Meta' },
    { value: 'gclid', label: 'Google Click ID (gclid)', badge: 'Google' },
    { value: 'wbraid', label: 'Google iOS Web-to-App (wbraid)', badge: 'Google iOS' },
    { value: 'gbraid', label: 'Google iOS App-to-Web (gbraid)', badge: 'Google iOS' },
    { value: 'dclid', label: 'Google Display / DV360 Click ID (dclid)', badge: 'DV360' },
    { value: 'ttclid', label: 'TikTok Click ID (ttclid)', badge: 'TikTok' },
    { value: 'msclkid', label: 'Microsoft / Bing Click ID (msclkid)', badge: 'Bing' },
    { value: 'li_fat_id', label: 'LinkedIn Ads Click ID (li_fat_id)', badge: 'LinkedIn' },
    { value: 'twclid', label: 'X / Twitter Click ID (twclid)', badge: 'X' },
    { value: 'scid', label: 'Snapchat Click ID (scid)', badge: 'Snap' },
    { value: 'epik', label: 'Pinterest Click ID (epik)', badge: 'Pinterest' },
    { value: 'rdt_cid', label: 'Reddit Click ID (rdt_cid)', badge: 'Reddit' },
    { value: 'tblci', label: 'Taboola Click ID (tblci)', badge: 'Taboola' },
    { value: 'ob_click_id', label: 'Outbrain Click ID (ob_click_id / obOrigUrl)', badge: 'Outbrain' },
    { value: 'mgclid', label: 'MGID Click ID (mgclid)', badge: 'MGID' },
    { value: 'yclid', label: 'Yandex Direct Click ID (yclid)', badge: 'Yandex' },
    { value: 'click_id', label: 'Affiliate S2S Click ID (click_id / subid)', badge: 'S2S' },
  ],

  fraud_score: [
    { value: '25', label: '25 (Low Risk Threshold - Use with <=)', badge: 'Clean Humans' },
    { value: '50', label: '50 (Moderate Risk Threshold)', badge: 'Balanced' },
    { value: '70', label: '70 (High Risk Threshold - Use with >=)', badge: 'Bots & Proxies' },
  ],

  sec_fetch_site: [
    { value: 'cross-site', label: 'cross-site (External Ad Click / Redirect)', badge: 'Real Click' },
    { value: 'same-origin', label: 'same-origin (Internal Navigation)' },
    { value: 'same-site', label: 'same-site (Subdomain Navigation)' },
    { value: 'none', label: 'none (Direct Address Bar / Scraper)' },
  ],

  utm_source: [
    { value: 'facebook', label: 'facebook (Meta Ads)', badge: 'Meta' },
    { value: 'instagram', label: 'instagram (IG Ads)', badge: 'Meta' },
    { value: 'google', label: 'google (Google Ads)', badge: 'Google' },
    { value: 'youtube', label: 'youtube (YouTube Ads)', badge: 'Video' },
    { value: 'tiktok', label: 'tiktok (TikTok Ads)', badge: 'TikTok' },
    { value: 'snapchat', label: 'snapchat (Snap Ads)', badge: 'Snap' },
    { value: 'linkedin', label: 'linkedin (LinkedIn Ads)' },
    { value: 'bing', label: 'bing (Microsoft Ads)', badge: 'Search' },
    { value: 'pinterest', label: 'pinterest (Pinterest Ads)' },
    { value: 'reddit', label: 'reddit (Reddit Ads)' },
    { value: 'x_twitter', label: 'x_twitter (X Ads)' },
    { value: 'taboola', label: 'taboola (Taboola Native)', badge: 'Native' },
    { value: 'outbrain', label: 'outbrain (Outbrain Native)', badge: 'Native' },
    { value: 'mgid', label: 'mgid (MGID Native)', badge: 'Native' },
    { value: 'propellerads', label: 'propellerads (PropellerAds)', badge: 'Push/Pop' },
    { value: 'zeropark', label: 'zeropark (Zeropark)', badge: 'Push/Pop' },
    { value: 'amazon_ads', label: 'amazon_ads (Amazon Ads)', badge: 'Retail' },
    { value: 'newsletter', label: 'newsletter (Email / CRM)' },
  ],

  utm_medium: [
    { value: 'cpc', label: 'cpc (Cost Per Click / Search)', badge: 'Paid' },
    { value: 'paid_social', label: 'paid_social (Meta / TikTok Paid)', badge: 'Paid Social' },
    { value: 'native', label: 'native (Taboola / Outbrain / MGID)', badge: 'Native' },
    { value: 'programmatic', label: 'programmatic (DV360 / TTD)', badge: 'DSP' },
    { value: 'display', label: 'display (Banner / Native)' },
    { value: 'push', label: 'push (Push Notification Ads)', badge: 'Push' },
    { value: 'popunder', label: 'popunder (Popunder / Redirect)', badge: 'Pop' },
    { value: 'email', label: 'email (Newsletter / Drip)' },
    { value: 'affiliate', label: 'affiliate (Partner / S2S)' },
    { value: 'organic', label: 'organic' },
    { value: 'referral', label: 'referral' },
  ],

  referrer_domain: [
    { value: 'l.facebook.com', label: 'l.facebook.com (Meta Link Shim)', badge: 'Meta' },
    { value: 'l.instagram.com', label: 'l.instagram.com (Instagram Link Shim)', badge: 'Instagram' },
    { value: 'google.com', label: 'google.com (Google Search / Ads)', badge: 'Google' },
    { value: 'youtube.com', label: 'youtube.com (YouTube)', badge: 'YouTube' },
    { value: 'tiktok.com', label: 'tiktok.com (TikTok)', badge: 'TikTok' },
    { value: 't.co', label: 't.co (X / Twitter Shortlink)', badge: 'X' },
    { value: 'lnkd.in', label: 'lnkd.in (LinkedIn)', badge: 'LinkedIn' },
    { value: 'taboola.com', label: 'taboola.com (Taboola)', badge: 'Native' },
    { value: 'outbrain.com', label: 'outbrain.com (Outbrain)', badge: 'Native' },
    { value: 'bing.com', label: 'bing.com (Microsoft Bing)', badge: 'Bing' },
    { value: 'reddit.com', label: 'reddit.com (Reddit)', badge: 'Reddit' },
    { value: 'Direct', label: 'Direct (Empty Referrer)' },
  ],
};

export function hasPresetOptions(type: string): boolean {
  return Boolean(TARGET_VALUE_PRESETS[type]);
}

export function getPresetsForType(type: string): PresetOption[] {
  return TARGET_VALUE_PRESETS[type] || [];
}

export function getDefaultValueForType(type: string): string {
  const presets = TARGET_VALUE_PRESETS[type];
  if (presets && presets.length > 0) {
    return presets[0].value;
  }
  return '';
}
