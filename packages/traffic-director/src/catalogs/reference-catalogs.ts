import { Country, State, City } from 'country-state-city';
import { getCache, setCache } from '@workspace/backend-infra';
import { AD_NETWORK_CATALOG } from './ad-networks';

export interface CatalogOption {
  value: string;
  label: string;
  badge?: string;
  meta?: Record<string, string>;
}

const POPULAR_ISO_COUNTRIES = new Map<string, string>([
  ['US', 'Tier 1'],
  ['GB', 'Tier 1'],
  ['CA', 'Tier 1'],
  ['AU', 'Tier 1'],
  ['DE', 'Tier 1 EU'],
  ['FR', 'Tier 1 EU'],
  ['NL', 'Tier 1 EU'],
  ['SG', 'Tier 1 APAC'],
  ['AE', 'MENA'],
  ['SA', 'MENA'],
  ['IN', 'High Volume'],
  ['BR', 'LATAM'],
  ['MX', 'LATAM'],
  ['IE', 'EU Hub'],
]);

function computeUtcOffset(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date());
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (tzPart) return tzPart.replace('GMT', 'UTC');
  } catch {
    // Fallback below
  }
  return 'UTC';
}

const BASE_ISO_639_LANGUAGES: Array<[string, string]> = [
  ['aa', 'Afar'], ['ab', 'Abkhazian'], ['ae', 'Avestan'], ['af', 'Afrikaans'], ['ak', 'Akan'],
  ['am', 'Amharic'], ['an', 'Aragonese'], ['ar', 'Arabic'], ['as', 'Assamese'], ['av', 'Avaric'],
  ['ay', 'Aymara'], ['az', 'Azerbaijani'], ['ba', 'Bashkir'], ['be', 'Belarusian'], ['bg', 'Bulgarian'],
  ['bh', 'Bihari'], ['bi', 'Bislama'], ['bm', 'Bambara'], ['bn', 'Bengali'], ['bo', 'Tibetan'],
  ['br', 'Breton'], ['bs', 'Bosnian'], ['ca', 'Catalan'], ['ce', 'Chechen'], ['ch', 'Chamorro'],
  ['co', 'Corsican'], ['cr', 'Cree'], ['cs', 'Czech'], ['cu', 'Church Slavic'], ['cv', 'Chuvash'],
  ['cy', 'Welsh'], ['da', 'Danish'], ['de', 'German'], ['dv', 'Divehi'], ['dz', 'Dzongkha'],
  ['ee', 'Ewe'], ['el', 'Greek'], ['en', 'English'], ['eo', 'Esperanto'], ['es', 'Spanish'],
  ['et', 'Estonian'], ['eu', 'Basque'], ['fa', 'Persian'], ['ff', 'Fulah'], ['fi', 'Finnish'],
  ['fj', 'Fijian'], ['fo', 'Faroese'], ['fr', 'French'], ['fy', 'Western Frisian'], ['ga', 'Irish'],
  ['gd', 'Scottish Gaelic'], ['gl', 'Galician'], ['gn', 'Guarani'], ['gu', 'Gujarati'], ['gv', 'Manx'],
  ['ha', 'Hausa'], ['he', 'Hebrew'], ['hi', 'Hindi'], ['ho', 'Hiri Motu'], ['hr', 'Croatian'],
  ['ht', 'Haitian Creole'], ['hu', 'Hungarian'], ['hy', 'Armenian'], ['hz', 'Herero'], ['ia', 'Interlingua'],
  ['id', 'Indonesian'], ['ie', 'Interlingue'], ['ig', 'Igbo'], ['ii', 'Sichuan Yi'], ['ik', 'Inupiaq'],
  ['io', 'Ido'], ['is', 'Icelandic'], ['it', 'Italian'], ['iu', 'Inuktitut'], ['ja', 'Japanese'],
  ['jv', 'Javanese'], ['ka', 'Georgian'], ['kg', 'Kongo'], ['ki', 'Kikuyu'], ['kj', 'Kuanyama'],
  ['kk', 'Kazakh'], ['kl', 'Kalaallisut'], ['km', 'Khmer'], ['kn', 'Kannada'], ['ko', 'Korean'],
  ['kr', 'Kanuri'], ['ks', 'Kashmiri'], ['ku', 'Kurdish'], ['kv', 'Komi'], ['kw', 'Cornish'],
  ['ky', 'Kyrgyz'], ['la', 'Latin'], ['lb', 'Luxembourgish'], ['lg', 'Ganda'], ['li', 'Limburgish'],
  ['ln', 'Lingala'], ['lo', 'Lao'], ['lt', 'Lithuanian'], ['lu', 'Luba-Katanga'], ['lv', 'Latvian'],
  ['mg', 'Malagasy'], ['mh', 'Marshallese'], ['mi', 'Maori'], ['mk', 'Macedonian'], ['ml', 'Malayalam'],
  ['mn', 'Mongolian'], ['mr', 'Marathi'], ['ms', 'Malay'], ['mt', 'Maltese'], ['my', 'Burmese'],
  ['na', 'Nauru'], ['nb', 'Norwegian Bokmal'], ['nd', 'North Ndebele'], ['ne', 'Nepali'], ['ng', 'Ndonga'],
  ['nl', 'Dutch'], ['nn', 'Norwegian Nynorsk'], ['no', 'Norwegian'], ['nr', 'South Ndebele'], ['nv', 'Navajo'],
  ['ny', 'Chichewa'], ['oc', 'Occitan'], ['oj', 'Ojibwa'], ['om', 'Oromo'], ['or', 'Odia'],
  ['os', 'Ossetian'], ['pa', 'Punjabi'], ['pi', 'Pali'], ['pl', 'Polish'], ['ps', 'Pashto'],
  ['pt', 'Portuguese'], ['qu', 'Quechua'], ['rm', 'Romansh'], ['rn', 'Rundi'], ['ro', 'Romanian'],
  ['ru', 'Russian'], ['rw', 'Kinyarwanda'], ['sa', 'Sanskrit'], ['sc', 'Sardinian'], ['sd', 'Sindhi'],
  ['se', 'Northern Sami'], ['sg', 'Sango'], ['si', 'Sinhala'], ['sk', 'Slovak'], ['sl', 'Slovenian'],
  ['sm', 'Samoan'], ['sn', 'Shona'], ['so', 'Somali'], ['sq', 'Albanian'], ['sr', 'Serbian'],
  ['ss', 'Swati'], ['st', 'Southern Sotho'], ['su', 'Sundanese'], ['sv', 'Swedish'], ['sw', 'Swahili'],
  ['ta', 'Tamil'], ['te', 'Telugu'], ['tg', 'Tajik'], ['th', 'Thai'], ['ti', 'Tigrinya'],
  ['tk', 'Turkmen'], ['tl', 'Tagalog'], ['tn', 'Tswana'], ['to', 'Tonga'], ['tr', 'Turkish'],
  ['ts', 'Tsonga'], ['tt', 'Tatar'], ['tw', 'Twi'], ['ty', 'Tahitian'], ['ug', 'Uyghur'],
  ['uk', 'Ukrainian'], ['ur', 'Urdu'], ['uz', 'Uzbek'], ['ve', 'Venda'], ['vi', 'Vietnamese'],
  ['vo', 'Volapuk'], ['wa', 'Walloon'], ['wo', 'Wolof'], ['xh', 'Xhosa'], ['yi', 'Yiddish'],
  ['yo', 'Yoruba'], ['za', 'Zhuang'], ['zh', 'Chinese'], ['zu', 'Zulu'],
];

const REGIONAL_BCP47_LANGUAGES: Array<[string, string]> = [
  ['en-US', 'English (United States)'],
  ['en-GB', 'English (United Kingdom)'],
  ['en-IN', 'English (India)'],
  ['en-CA', 'English (Canada)'],
  ['en-AU', 'English (Australia)'],
  ['es-ES', 'Spanish (Spain)'],
  ['es-MX', 'Spanish (Mexico)'],
  ['es-419', 'Spanish (Latin America)'],
  ['pt-BR', 'Portuguese (Brazil)'],
  ['pt-PT', 'Portuguese (Portugal)'],
  ['fr-FR', 'French (France)'],
  ['fr-CA', 'French (Canada)'],
  ['de-DE', 'German (Germany)'],
  ['de-CH', 'German (Switzerland)'],
  ['zh-CN', 'Chinese (Simplified / China)'],
  ['zh-TW', 'Chinese (Traditional / Taiwan)'],
  ['zh-HK', 'Chinese (Hong Kong)'],
  ['ar-AE', 'Arabic (UAE)'],
  ['ar-SA', 'Arabic (Saudi Arabia)'],
  ['ar-EG', 'Arabic (Egypt)'],
  ['hi-IN', 'Hindi (India)'],
];

const BROWSER_DEFINITIONS: Array<[string, string, string?]> = [
  ['chrome', 'Google Chrome', 'Popular'],
  ['chrome_mobile', 'Google Chrome Mobile', 'Popular'],
  ['safari', 'Apple Safari', 'Popular'],
  ['mobile_safari', 'Apple Mobile Safari (iOS WebKit)', 'Popular'],
  ['instagram', 'Instagram In-App Browser', 'Social WebView'],
  ['facebook', 'Facebook / Meta In-App (FBAV/FBAN)', 'Social WebView'],
  ['messenger', 'Meta Messenger In-App Browser', 'Social WebView'],
  ['tiktok', 'TikTok In-App Browser (Musical_ly / ByteDance)', 'Social WebView'],
  ['snapchat', 'Snapchat In-App Browser', 'Social WebView'],
  ['whatsapp', 'WhatsApp In-App Browser', 'Social WebView'],
  ['telegram', 'Telegram In-App Browser', 'Social WebView'],
  ['pinterest', 'Pinterest In-App Browser', 'Social WebView'],
  ['linkedin', 'LinkedIn In-App Browser', 'Social WebView'],
  ['reddit', 'Reddit In-App Browser', 'Social WebView'],
  ['twitter', 'X / Twitter In-App Browser', 'Social WebView'],
  ['discord', 'Discord In-App Browser', 'Social WebView'],
  ['wechat', 'WeChat (MicroMessenger) Browser', 'Social WebView'],
  ['line', 'LINE In-App Browser', 'Social WebView'],
  ['kakaotalk', 'KakaoTalk In-App Browser', 'Social WebView'],
  ['alipay', 'Alipay In-App Browser', 'App WebView'],
  ['aliexpress', 'AliExpress In-App Browser', 'App WebView'],
  ['amazon_shopping', 'Amazon Shopping App WebView', 'App WebView'],
  ['youtube_inapp', 'YouTube In-App Browser', 'Social WebView'],
  ['gmail_inapp', 'Gmail In-App WebView', 'Email WebView'],
  ['outlook_inapp', 'Microsoft Outlook In-App WebView', 'Email WebView'],
  ['in_app_webview', 'Generic Android/iOS WebView (All Apps)', 'WebView'],
  ['firefox', 'Mozilla Firefox'],
  ['firefox_mobile', 'Mozilla Firefox Mobile'],
  ['firefox_focus', 'Mozilla Firefox Focus', 'Privacy'],
  ['edge', 'Microsoft Edge'],
  ['edge_mobile', 'Microsoft Edge Mobile'],
  ['samsung_browser', 'Samsung Internet Browser', 'Mobile'],
  ['brave', 'Brave Browser', 'Privacy'],
  ['opera', 'Opera Desktop'],
  ['opera_gx', 'Opera GX (Gaming)'],
  ['opera_mini', 'Opera Mini'],
  ['opera_touch', 'Opera Touch / Mobile'],
  ['vivaldi', 'Vivaldi Browser'],
  ['arc', 'Arc Browser'],
  ['duckduckgo', 'DuckDuckGo Privacy Browser', 'Privacy'],
  ['aloha', 'Aloha Browser', 'Privacy/VPN'],
  ['tor_browser', 'Tor Browser', 'Anonymity'],
  ['mullvad', 'Mullvad Browser', 'Privacy'],
  ['librewolf', 'LibreWolf'],
  ['waterfox', 'Waterfox'],
  ['palemoon', 'Pale Moon'],
  ['seamonkey', 'SeaMonkey'],
  ['kmeleon', 'K-Meleon'],
  ['basilisk', 'Basilisk'],
  ['midori', 'Midori'],
  ['epiphany', 'GNOME Web (Epiphany)'],
  ['konqueror', 'Konqueror'],
  ['falkon', 'Falkon'],
  ['otter', 'Otter Browser'],
  ['qutebrowser', 'qutebrowser'],
  ['netsurf', 'NetSurf'],
  ['uc_browser', 'UC Browser', 'Mobile'],
  ['uc_mini', 'UC Mini'],
  ['miui_browser', 'Xiaomi Mi Browser / Mint Browser', 'OEM Mobile'],
  ['vivo_browser', 'Vivo Browser', 'OEM Mobile'],
  ['oppo_browser', 'Oppo / ColorOS HeyTap Browser', 'OEM Mobile'],
  ['realme_browser', 'Realme Browser', 'OEM Mobile'],
  ['huawei_browser', 'Huawei Browser', 'OEM Mobile'],
  ['honor_browser', 'Honor Browser', 'OEM Mobile'],
  ['oneplus_browser', 'OnePlus Browser', 'OEM Mobile'],
  ['yandex', 'Yandex Browser'],
  ['yandex_lite', 'Yandex Lite'],
  ['kiwi', 'Kiwi Browser (Android Extensions)'],
  ['phoenix', 'Phoenix Browser', 'Mobile'],
  ['puffin', 'Puffin Cloud Browser', 'Cloud Proxy'],
  ['maxthon', 'Maxthon Cloud Browser'],
  ['qq_browser', 'Tencent QQ Browser'],
  ['baidu_browser', 'Baidu Browser'],
  ['sogou_browser', 'Sogou Explorer'],
  ['360_secure', '360 Secure Browser'],
  ['2345_explorer', '2345 Explorer'],
  ['liebao', 'Cheetah (Liebao) Browser'],
  ['quark', 'Quark Browser'],
  ['naver_whale', 'Naver Whale'],
  ['swing', 'Swing Browser'],
  ['sleipnir', 'Sleipnir'],
  ['lunascape', 'Lunascape'],
  ['coc_coc', 'Coc Coc Browser'],
  ['ecosia', 'Ecosia Browser'],
  ['cake', 'Cake Web Browser'],
  ['dolphin', 'Dolphin Browser'],
  ['cm_browser', 'CM Browser'],
  ['apusan', 'APUS Browser'],
  ['mint', 'Mint Browser'],
  ['via', 'Via Browser'],
  ['soul', 'Soul Browser'],
  ['oh_web', 'OH Web Browser'],
  ['lightning', 'Lightning Browser'],
  ['hermit', 'Hermit Lite Apps Browser'],
  ['bromite', 'Bromite'],
  ['cromite', 'Cromite'],
  ['vanadium', 'Vanadium (GrapheneOS)'],
  ['ungoogled_chromium', 'Ungoogled Chromium'],
  ['chromium', 'Chromium Open Source'],
  ['chromium_embedded', 'Chromium Embedded Framework (CEF)', 'Embedded'],
  ['electron', 'Electron Shell', 'Embedded'],
  ['tauri_webview', 'Tauri / System WebView2', 'Embedded'],
  ['edge_webview2', 'Microsoft Edge WebView2', 'Embedded'],
  ['ios_wkwebview', 'Apple WKWebView', 'Embedded'],
  ['ios_sfsafariviewcontroller', 'Apple SFSafariViewController', 'Embedded'],
  ['android_custom_tabs', 'Chrome Custom Tabs (Android)', 'Embedded'],
  ['blackberry_browser', 'BlackBerry Browser'],
  ['silk', 'Amazon Silk (Fire Tablet / TV)'],
  ['tesla_browser', 'Tesla In-Car Browser'],
  ['nintendo_browser', 'Nintendo NetFront Browser'],
  ['playstation_browser', 'PlayStation WebKit Browser'],
  ['xbox_edge', 'Xbox Edge Browser'],
  ['tizen_browser', 'Samsung Tizen TV Browser'],
  ['webos_browser', 'LG webOS TV Browser'],
  ['kaios_browser', 'KaiOS Browser'],
  ['nokia_xpress', 'Nokia Xpress Browser'],
  ['ie11', 'Internet Explorer 11', 'Legacy'],
  ['ie_legacy', 'Internet Explorer (IE 6–10)', 'Legacy'],
  ['edge_legacy', 'Microsoft Edge Legacy (EdgeHTML)', 'Legacy'],
  ['lynx', 'Lynx Text Browser', 'CLI'],
  ['w3m', 'w3m Text Browser', 'CLI'],
  ['links', 'Links Text Browser', 'CLI'],
  ['headless_chrome', 'HeadlessChrome', 'Automation'],
  ['playwright', 'Playwright Browser', 'Automation'],
  ['puppeteer', 'Puppeteer Chromium', 'Automation'],
  ['selenium', 'Selenium WebDriver', 'Automation'],
  ['phantomjs', 'PhantomJS', 'Automation'],
  ['cypress', 'Cypress Test Runner', 'Automation'],
  ['splash', 'Scrapy Splash WebKit', 'Automation'],
  ['jsdom', 'jsdom Synthetic Browser', 'Automation'],
  ['curl', 'cURL HTTP Client', 'CLI / Bot'],
  ['wget', 'GNU Wget', 'CLI / Bot'],
  ['httpie', 'HTTPie Client', 'CLI / Bot'],
  ['python_requests', 'Python Requests / urllib3', 'Script / Bot'],
  ['python_httpx', 'Python HTTPX / aiohttp', 'Script / Bot'],
  ['go_http', 'Go net/http Client', 'Script / Bot'],
  ['axios_node', 'Node.js Axios / Undici / Fetch', 'Script / Bot'],
  ['java_okhttp', 'Java OkHttp / HttpClient', 'Script / Bot'],
  ['postman', 'Postman Runtime', 'API Client'],
  ['insomnia', 'Insomnia REST Client', 'API Client'],
  ['googlebot', 'Googlebot Crawler', 'Search Bot'],
  ['adsbot_google', 'AdsBot-Google', 'Ad Crawler'],
  ['mediapartners_google', 'Mediapartners-Google', 'Ad Crawler'],
  ['facebookexternalhit', 'facebookexternalhit', 'Link Preview'],
  ['meta_externalagent', 'meta-externalagent / Facebot', 'Crawler'],
  ['bingbot', 'Bingbot Crawler', 'Search Bot'],
  ['applebot', 'Applebot Crawler', 'Search Bot'],
  ['yandexbot', 'YandexBot Crawler', 'Search Bot'],
  ['baiduspider', 'Baiduspider Crawler', 'Search Bot'],
  ['duckduckbot', 'DuckDuckBot Crawler', 'Search Bot'],
  ['linkedinbot', 'LinkedInBot', 'Link Preview'],
  ['twitterbot', 'Twitterbot', 'Link Preview'],
  ['slackbot', 'Slackbot Link Expander', 'Link Preview'],
  ['telegrambot', 'TelegramBot', 'Link Preview'],
  ['whatsapp_preview', 'WhatsApp Link Preview', 'Link Preview'],
  ['ahrefsbot', 'AhrefsBot', 'SEO Bot'],
  ['semrushbot', 'SemrushBot', 'SEO Bot'],
  ['mj12bot', 'MJ12bot / Majestic', 'SEO Bot'],
  ['bytespider', 'Bytespider (ByteDance)', 'Crawler'],
];

const OS_DEFINITIONS: Array<[string, string, string?]> = [
  ['ios', 'Apple iOS (All Versions)', 'Mobile'],
  ['ios_18', 'Apple iOS 18', 'Mobile'],
  ['ios_17', 'Apple iOS 17', 'Mobile'],
  ['ios_16', 'Apple iOS 16', 'Mobile'],
  ['ios_15', 'Apple iOS 15 & Older', 'Mobile'],
  ['ipados', 'Apple iPadOS', 'Tablet'],
  ['android', 'Google Android (All Versions)', 'Mobile'],
  ['android_15', 'Android 15', 'Mobile'],
  ['android_14', 'Android 14', 'Mobile'],
  ['android_13', 'Android 13', 'Mobile'],
  ['android_12', 'Android 12', 'Mobile'],
  ['android_11', 'Android 11 & Older', 'Mobile'],
  ['android_tv', 'Android TV / Google TV', 'Smart TV'],
  ['harmonyos', 'Huawei HarmonyOS', 'Mobile'],
  ['hyperos', 'Xiaomi HyperOS', 'Mobile'],
  ['fire_os', 'Amazon Fire OS', 'Tablet/TV'],
  ['windows', 'Microsoft Windows (All)', 'Desktop'],
  ['windows_11', 'Windows 11 / NT 10.0', 'Desktop'],
  ['windows_10', 'Windows 10', 'Desktop'],
  ['windows_8_1', 'Windows 8.1', 'Desktop'],
  ['windows_8', 'Windows 8', 'Desktop'],
  ['windows_7', 'Windows 7', 'Desktop'],
  ['windows_server', 'Windows Server', 'Server'],
  ['macos', 'Apple macOS (All)', 'Desktop'],
  ['macos_sequoia', 'macOS Sequoia (15.x)', 'Desktop'],
  ['macos_sonoma', 'macOS Sonoma (14.x)', 'Desktop'],
  ['macos_ventura', 'macOS Ventura (13.x)', 'Desktop'],
  ['chromeos', 'Google ChromeOS', 'Desktop'],
  ['linux', 'Linux (Generic / Desktop)', 'Desktop/Server'],
  ['ubuntu', 'Ubuntu Linux', 'Linux'],
  ['debian', 'Debian GNU/Linux', 'Linux'],
  ['fedora', 'Fedora Linux', 'Linux'],
  ['amazon_linux', 'Amazon Linux (AWS)', 'Cloud Server'],
  ['alpine_linux', 'Alpine Linux (Container)', 'Cloud Server'],
  ['centos', 'CentOS / Rocky / AlmaLinux', 'Cloud Server'],
  ['arch_linux', 'Arch Linux', 'Linux'],
  ['kali_linux', 'Kali Linux', 'Linux'],
  ['mint_linux', 'Linux Mint', 'Linux'],
  ['freebsd', 'FreeBSD', 'Unix'],
  ['openbsd', 'OpenBSD', 'Unix'],
  ['tvos', 'Apple tvOS', 'Smart TV'],
  ['watchos', 'Apple watchOS', 'Wearable'],
  ['visionos', 'Apple visionOS', 'Spatial'],
  ['tizen', 'Samsung Tizen', 'Smart TV'],
  ['webos', 'LG webOS', 'Smart TV'],
  ['kaios', 'KaiOS', 'Feature Phone'],
  ['blackberry_os', 'BlackBerry OS / QNX', 'Legacy'],
  ['symbian', 'Symbian OS', 'Legacy'],
];

const DEVICE_BRAND_DEFINITIONS: Array<[string, string]> = [
  ['Apple', 'Apple (iPhone, iPad, Mac)'],
  ['Samsung', 'Samsung (Galaxy S/A/M/Tab)'],
  ['Xiaomi', 'Xiaomi'],
  ['Redmi', 'Redmi (Xiaomi)'],
  ['POCO', 'POCO (Xiaomi)'],
  ['OnePlus', 'OnePlus'],
  ['Vivo', 'Vivo'],
  ['iQOO', 'iQOO (Vivo)'],
  ['Oppo', 'Oppo'],
  ['Realme', 'Realme'],
  ['Google', 'Google Pixel / Chromebook'],
  ['Huawei', 'Huawei'],
  ['Honor', 'Honor'],
  ['Motorola', 'Motorola'],
  ['Nothing', 'Nothing Phone'],
  ['Sony', 'Sony Xperia'],
  ['Asus', 'ASUS (ROG / Zenfone)'],
  ['Nokia', 'Nokia / HMD Global'],
  ['LG', 'LG Electronics'],
  ['Lenovo', 'Lenovo / ThinkPad'],
  ['Microsoft', 'Microsoft Surface / Xbox'],
  ['Dell', 'Dell / Alienware'],
  ['HP', 'HP (Pavilion / EliteBook / Victus)'],
  ['Acer', 'Acer (Predator / Nitro)'],
  ['MSI', 'MSI'],
  ['Razer', 'Razer'],
  ['HTC', 'HTC'],
  ['ZTE', 'ZTE / RedMagic / Nubia'],
  ['Infinix', 'Infinix'],
  ['Tecno', 'Tecno Mobile'],
  ['Itel', 'Itel Mobile'],
  ['Lava', 'Lava International'],
  ['Micromax', 'Micromax'],
  ['Meizu', 'Meizu'],
  ['BlackBerry', 'BlackBerry'],
  ['Fairphone', 'Fairphone'],
  ['TCL', 'TCL'],
  ['Alcatel', 'Alcatel'],
  ['Doogee', 'Doogee'],
  ['Ulefone', 'Ulefone'],
  ['Oukitel', 'Oukitel'],
  ['Cubot', 'Cubot'],
  ['Blackview', 'Blackview'],
  ['Sharp', 'Sharp Aquos'],
  ['Kyocera', 'Kyocera'],
  ['Fujitsu', 'Fujitsu'],
  ['Panasonic', 'Panasonic'],
  ['Toshiba', 'Toshiba'],
  ['Amazon', 'Amazon (Fire / Kindle)'],
  ['Roku', 'Roku Streaming'],
  ['Nintendo', 'Nintendo Switch'],
  ['Sony PlayStation', 'Sony PlayStation'],
  ['Valve', 'Valve Steam Deck'],
  ['Nvidia', 'NVIDIA Shield'],
  ['Gigabyte', 'Gigabyte'],
  ['Framework', 'Framework Laptop'],
  ['System76', 'System76'],
  ['Chromebook OEM', 'Generic Chromebook OEM'],
  ['Hisense', 'Hisense'],
  ['Philips', 'Philips TV'],
  ['Vizio', 'Vizio SmartCast'],
  ['Casio', 'Casio'],
  ['Cat', 'CAT Rugged Phones'],
  ['Sonim', 'Sonim Rugged'],
  ['Crosscall', 'Crosscall'],
  ['Shift', 'Shiftphone'],
  ['Teracube', 'Teracube'],
  ['Benco', 'Benco'],
  ['Symphony', 'Symphony'],
  ['Walton', 'Walton'],
  ['QMobile', 'QMobile'],
  ['DEXP', 'DEXP'],
  ['BQ', 'BQ Mobile'],
  ['Wiko', 'Wiko'],
  ['Archos', 'Archos'],
  ['Umidigi', 'Umidigi'],
  ['Leagoo', 'Leagoo'],
  ['Elephone', 'Elephone'],
  ['Vernee', 'Vernee'],
  ['Homtom', 'Homtom'],
  ['Bluboo', 'Bluboo'],
  ['Chuwi', 'Chuwi'],
  ['Teclast', 'Teclast'],
  ['Alldocube', 'Alldocube'],
  ['Bmax', 'BMAX'],
  ['Beelink', 'Beelink'],
  ['Minisforum', 'Minisforum'],
  ['NZXT', 'NZXT'],
  ['Corsair', 'Corsair'],
  ['Framework PC', 'Custom PC / Desktop'],
  ['Unihertz', 'Unihertz'],
  ['Essential', 'Essential'],
  ['Smartisan', 'Smartisan'],
  ['Nubia', 'Nubia'],
  ['Black Shark', 'Black Shark'],
  ['Vertu', 'Vertu'],
  ['Gionee', 'Gionee'],
  ['Karbonn', 'Karbonn'],
  ['Spice', 'Spice'],
  ['Intex', 'Intex'],
  ['Panasonic Mobile', 'Panasonic Eluga'],
  ['BLU', 'BLU Products'],
  ['Kogan', 'Kogan'],
  ['General Mobile', 'General Mobile'],
];

const CONNECTION_TYPES_DEFINITIONS: Array<[string, string, string]> = [
  ['residential', 'Residential Broadband (Home ISP / FTTH)', 'Clean'],
  ['fiber', 'Fiber Optic (Dedicated FTTH / GPON)', 'Clean'],
  ['cable', 'Cable Broadband (DOCSIS / Coax)', 'Clean'],
  ['dsl', 'DSL / ADSL Copper Broadband', 'Clean'],
  ['cellular', 'Mobile Cellular Carrier (4G / LTE / 5G)', 'High Trust'],
  ['corporate', 'Corporate / Enterprise Network', 'Business'],
  ['education', 'University / Educational Network', 'Academic'],
  ['datacenter', 'Cloud Datacenter / Hosting Provider', 'Automated Risk'],
  ['satellite', 'Satellite Broadband (Starlink / HughesNet / Viasat)', 'Mobile/Remote'],
  ['vpn', 'Commercial VPN / Anonymizer Tunnel', 'Masked'],
  ['tor', 'Tor Anonymity Exit Node', 'High Risk'],
  ['unknown', 'Unknown / Unclassified Connection', 'Unverified'],
];

const UTM_AND_CLICK_PARAM_DEFINITIONS: Array<[string, string, string?]> = [
  ['utm_source', 'utm_source (Traffic Source: facebook, google, tiktok)', 'Standard UTM'],
  ['utm_medium', 'utm_medium (Marketing Medium: cpc, paid_social, email)', 'Standard UTM'],
  ['utm_campaign', 'utm_campaign (Campaign Name / Promo Tag)', 'Standard UTM'],
  ['utm_id', 'utm_id (Campaign ID — GA4 / Meta / Google)', 'Standard UTM'],
  ['utm_term', 'utm_term (Search Keyword / Adset Target)', 'Standard UTM'],
  ['utm_content', 'utm_content (Ad Creative / A-B Variation)', 'Standard UTM'],
  ['utm_source_platform', 'utm_source_platform (GA4 Ad Platform)', 'GA4 Extended'],
  ['utm_creative_format', 'utm_creative_format (Video / Carousel / Display)', 'GA4 Extended'],
  ['utm_marketing_tactic', 'utm_marketing_tactic (Prospecting / Remarketing)', 'GA4 Extended'],
  ['fbclid', 'fbclid (Meta Click Identifier)', 'Platform Click ID'],
  ['gclid', 'gclid (Google Ads Click Identifier)', 'Platform Click ID'],
  ['wbraid', 'wbraid (Google iOS Web-to-App Click ID)', 'Platform Click ID'],
  ['gbraid', 'gbraid (Google iOS App-to-Web Click ID)', 'Platform Click ID'],
  ['ttclid', 'ttclid (TikTok Ads Click Identifier)', 'Platform Click ID'],
  ['msclkid', 'msclkid (Microsoft / Bing Ads Click ID)', 'Platform Click ID'],
  ['li_fat_id', 'li_fat_id (LinkedIn Ads Click ID)', 'Platform Click ID'],
  ['twclid', 'twclid (X / Twitter Ads Click ID)', 'Platform Click ID'],
  ['scid', 'scid / ScCid (Snapchat Click ID)', 'Platform Click ID'],
  ['epik', 'epik (Pinterest Click Identifier)', 'Platform Click ID'],
  ['rdt_cid', 'rdt_cid (Reddit Ads Click Identifier)', 'Platform Click ID'],
  ['dclid', 'dclid (Google Display / DV360 Click ID)', 'Platform Click ID'],
  ['tblci', 'tblci (Taboola Native Click ID)', 'Native Click ID'],
  ['ob_click_id', 'ob_click_id / obOrigUrl (Outbrain Click ID)', 'Native Click ID'],
  ['mgclid', 'mgclid (MGID Native Click ID)', 'Native Click ID'],
  ['yclid', 'yclid (Yandex Direct Click ID)', 'Platform Click ID'],
  ['click_id', 'click_id (Tracker S2S Click Macro)', 'Affiliate / S2S'],
  ['sub1', 'sub1 / subid (Publisher Sub-ID 1)', 'Affiliate / S2S'],
  ['sub2', 'sub2 (Publisher Sub-ID 2)', 'Affiliate / S2S'],
  ['aff_id', 'aff_id (Affiliate / Partner ID)', 'Affiliate / S2S'],
  ['ref', 'ref (Referral Tag)', 'Custom'],
];

let cachedCountries: CatalogOption[] | null = null;
let cachedTimezones: CatalogOption[] | null = null;
let cachedAllStates: ReturnType<typeof State.getAllStates> | null = null;
let cachedAllCities: ReturnType<typeof City.getAllCities> | null = null;
let lastOsmRequestAt = 0;
const osmMemoryCache = new Map<string, { expiresAt: number; items: CatalogOption[] }>();
const MAX_OSM_CACHE_ENTRIES = 500;
const OSM_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export class ReferenceCatalogService {
  static getCountries(): CatalogOption[] {
    if (cachedCountries) return cachedCountries;
    const all = Country.getAllCountries();
    const prioritized = all.map((c) => ({
      value: c.isoCode,
      label: `${c.name} (${c.isoCode})`,
      badge: POPULAR_ISO_COUNTRIES.get(c.isoCode),
      meta: {
        isoCode: c.isoCode,
        name: c.name,
        phonecode: c.phonecode || '',
        currency: c.currency || '',
      },
    }));
    // Put priority markets first while keeping all 250 searchable
    prioritized.sort((a, b) => {
      const aHot = POPULAR_ISO_COUNTRIES.has(a.value) ? 0 : 1;
      const bHot = POPULAR_ISO_COUNTRIES.has(b.value) ? 0 : 1;
      if (aHot !== bHot) return aHot - bHot;
      return a.label.localeCompare(b.label);
    });
    cachedCountries = prioritized;
    return cachedCountries;
  }

  static getTimezones(): CatalogOption[] {
    if (cachedTimezones) return cachedTimezones;
    let zones: string[] = [];
    try {
      zones = (Intl as any).supportedValuesOf?.('timeZone') || [];
    } catch {
      zones = [];
    }
    if (!zones.includes('UTC')) zones = ['UTC', ...zones];

    cachedTimezones = zones.map((tz) => {
      const offset = computeUtcOffset(tz);
      return {
        value: tz,
        label: `${tz} (${offset})`,
        badge: tz.split('/')[0] || 'UTC',
      };
    });
    return cachedTimezones;
  }

  static getLanguages(): CatalogOption[] {
    const base = BASE_ISO_639_LANGUAGES.map(([code, name]) => ({
      value: code,
      label: `${name} (${code})`,
      badge: 'ISO 639-1',
    }));
    const regional = REGIONAL_BCP47_LANGUAGES.map(([code, name]) => ({
      value: code,
      label: `${name} (${code})`,
      badge: 'Regional BCP-47',
    }));
    return [...regional, ...base];
  }

  static getBrowsers(): CatalogOption[] {
    return BROWSER_DEFINITIONS.map(([value, label, badge]) => ({
      value,
      label,
      ...(badge ? { badge } : {}),
    }));
  }

  static getOperatingSystems(): CatalogOption[] {
    return OS_DEFINITIONS.map(([value, label, badge]) => ({
      value,
      label,
      ...(badge ? { badge } : {}),
    }));
  }

  static getDeviceBrands(): CatalogOption[] {
    return DEVICE_BRAND_DEFINITIONS.map(([value, label]) => ({
      value,
      label,
    }));
  }

  static getConnectionTypes(): CatalogOption[] {
    return CONNECTION_TYPES_DEFINITIONS.map(([value, label, badge]) => ({
      value,
      label,
      badge,
    }));
  }

  static getUtmKeys(): CatalogOption[] {
    return UTM_AND_CLICK_PARAM_DEFINITIONS.map(([value, label, badge]) => ({
      value,
      label,
      ...(badge ? { badge } : {}),
    }));
  }

  static searchRegions(params: { country?: string; q?: string; limit?: number } = {}): CatalogOption[] {
    const limit = Math.min(Math.max(params.limit || 50, 1), 200);
    const q = (params.q || '').trim().toLowerCase();
    const country = (params.country || '').trim().toUpperCase();

    let source = country ? State.getStatesOfCountry(country) : (cachedAllStates ?? (cachedAllStates = State.getAllStates()));
    if (q) {
      source = source.filter(
        (s) => s.name.toLowerCase().includes(q) || s.isoCode.toLowerCase().includes(q)
      );
    }

    return source.slice(0, limit).map((s) => ({
      value: s.isoCode,
      label: `${s.name} (${s.isoCode}, ${s.countryCode})`,
      badge: s.countryCode,
      meta: { stateCode: s.isoCode, countryCode: s.countryCode, name: s.name },
    }));
  }

  static searchCities(params: { country?: string; state?: string; q?: string; limit?: number } = {}): CatalogOption[] {
    const limit = Math.min(Math.max(params.limit || 50, 1), 200);
    const q = (params.q || '').trim().toLowerCase();
    const country = (params.country || '').trim().toUpperCase();
    const state = (params.state || '').trim().toUpperCase();

    let source =
      country && state
        ? City.getCitiesOfState(country, state)
        : country
          ? City.getCitiesOfCountry(country) || []
          : (cachedAllCities ?? (cachedAllCities = City.getAllCities()));

    if (q) {
      source = source.filter((c) => c.name.toLowerCase().includes(q));
    }

    return source.slice(0, limit).map((c) => ({
      value: c.name,
      label: `${c.name} (${c.stateCode ? `${c.stateCode}, ` : ''}${c.countryCode})`,
      badge: c.countryCode,
      meta: { countryCode: c.countryCode, stateCode: c.stateCode || '' },
    }));
  }

  /**
   * Optional cached OpenStreetMap Photon lookup for dashboard street/locality suggestions only.
   * Respects 1 req/sec rate ceiling and caches responses for 30 days in Redis / memory.
   * Never executed on live redirect/evaluation paths.
   */
  static async searchOsmPlaces(query: string, limit = 10): Promise<CatalogOption[]> {
    const clean = (query || '').trim();
    if (clean.length < 3) return [];

    const boundedLimit = Math.min(Math.max(limit, 1), 25);
    const cacheKey = `td:osm:photon:${clean.toLowerCase()}:${boundedLimit}`;

    const memEntry = osmMemoryCache.get(cacheKey);
    if (memEntry && memEntry.expiresAt > Date.now()) {
      return memEntry.items;
    }

    try {
      const cached = (await getCache(cacheKey)) as CatalogOption[] | null;
      if (cached && Array.isArray(cached)) {
        if (osmMemoryCache.size >= MAX_OSM_CACHE_ENTRIES) {
          const oldest = osmMemoryCache.keys().next().value;
          if (oldest) osmMemoryCache.delete(oldest);
        }
        osmMemoryCache.set(cacheKey, { expiresAt: Date.now() + OSM_CACHE_TTL_MS, items: cached });
        return cached;
      }
    } catch {
      // Cache miss fallback
    }

    const now = Date.now();
    if (now - lastOsmRequestAt < 1050) {
      return [];
    }
    lastOsmRequestAt = now;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const endpoint = `https://photon.komoot.io/api/?q=${encodeURIComponent(clean)}&limit=${boundedLimit}`;
      const res = await fetch(endpoint, {
        signal: controller.signal,
        headers: {
          'User-Agent': '180-Traffic-Director/1.0 (+https://180workspace.com)',
          Accept: 'application/json',
        },
      });
      if (!res.ok) return [];
      const json: any = await res.json();
      const features: any[] = Array.isArray(json?.features) ? json.features : [];
      const results: CatalogOption[] = features
        .map((f) => {
          const p = f?.properties || {};
          const labelParts = [p.name, p.street, p.city || p.town || p.village, p.state, p.country].filter(Boolean);
          const value = String(p.city || p.name || p.postcode || clean).trim();
          return {
            value,
            label: labelParts.join(', ') || value,
            badge: p.countrycode ? String(p.countrycode).toUpperCase() : 'OSM',
            meta: {
              country: p.countrycode ? String(p.countrycode).toUpperCase() : '',
              city: String(p.city || p.town || ''),
              postcode: String(p.postcode || ''),
              street: String(p.street || ''),
            },
          };
        })
        .filter((x) => Boolean(x.value));

      if (osmMemoryCache.size >= MAX_OSM_CACHE_ENTRIES) {
        const oldest = osmMemoryCache.keys().next().value;
        if (oldest) osmMemoryCache.delete(oldest);
      }
      osmMemoryCache.set(cacheKey, { expiresAt: Date.now() + OSM_CACHE_TTL_MS, items: results });
      setCache(cacheKey, results, 30 * 24 * 60 * 60).catch(() => {});
      return results;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  static getCatalogBundle() {
    const countries = this.getCountries();
    const timezones = this.getTimezones();
    const languages = this.getLanguages();
    const browsers = this.getBrowsers();
    const os = this.getOperatingSystems();
    const deviceBrands = this.getDeviceBrands();
    const connectionTypes = this.getConnectionTypes();
    const utmKeys = this.getUtmKeys();

    return {
      counts: {
        countries: countries.length,
        regions: (cachedAllStates ?? (cachedAllStates = State.getAllStates())).length,
        cities: (cachedAllCities ?? (cachedAllCities = City.getAllCities())).length,
        timezones: timezones.length,
        languages: languages.length,
        browsers: browsers.length,
        os: os.length,
        deviceBrands: deviceBrands.length,
        connectionTypes: connectionTypes.length,
        utmKeys: utmKeys.length,
      },
      countries,
      timezones,
      languages,
      browsers,
      os,
      deviceBrands,
      connectionTypes,
      utmKeys,
      adNetworks: AD_NETWORK_CATALOG,
    };
  }
}
