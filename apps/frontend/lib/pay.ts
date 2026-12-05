'use client';

export interface OneEightyPayCheckoutOptions {
  sessionId: string;
  amount?: number;
  currency?: string;
  title?: string;
  planCode?: string;
  description?: string;
  payServerUrl?: string;
  returnUrl?: string;
  cancelUrl?: string;
  clientId?: string;
  uxMode?: 'bottom_sheet' | 'popup' | 'full_page';
  onSuccess?: (result: any) => void;
  onError?: (error: Error) => void;
  onCancel?: () => void;
}

export interface OneEightySubscriptionManagerOptions {
  subscriptionId: string;
  payServerUrl?: string;
  onCancelled?: () => void;
  onClose?: () => void;
}

const DEFAULT_PAY_URL = 'https://pay.vaishora.com';
const SDK_CDN_URLS = [
  'https://pay.vaishora.com/sdk/v1/180-core-sdk.min.js',
  'https://developer.180core.cloud/sdk/v1/180-core-sdk.min.js',
];

export const getPayServerUrl = (): string => {
  const envUrl = process.env.NEXT_PUBLIC_PAY_URL || process.env.NEXT_PUBLIC_180_PAY_URL || process.env.NEXT_PUBLIC_180_AUTH_URL;
  if (envUrl && !/^https?:\/\/profile\.180core\.cloud\/?$/i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  return DEFAULT_PAY_URL;
};

let sdkLoadPromise: Promise<any> | null = null;

async function ensureOfficialSdkLoaded(): Promise<any> {
  if (typeof window === 'undefined') return null;
  if ((window as any).OneEighty?.pay?.checkout) {
    return (window as any).OneEighty;
  }
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise((resolve) => {
    const tryLoad = (idx: number) => {
      if (idx >= SDK_CDN_URLS.length) {
        resolve(null);
        return;
      }
      const script = document.createElement('script');
      script.src = SDK_CDN_URLS[idx];
      script.async = true;
      script.onload = () => {
        resolve((window as any).OneEighty || null);
      };
      script.onerror = () => {
        tryLoad(idx + 1);
      };
      document.head.appendChild(script);
    };
    tryLoad(0);
  });

  return sdkLoadPromise;
}

export const OneEightyPay = {
  checkout: async (options: OneEightyPayCheckoutOptions): Promise<any> => {
    const baseUrl = options.payServerUrl || getPayServerUrl();
    const officialSdk = await ensureOfficialSdkLoaded();

    // Primary path per https://developer.180core.cloud/docs:
    // Use official 180 Core SDK modal popup (in-page iframe dialog on desktop / bottom sheet on mobile)
    if (officialSdk?.pay?.checkout) {
      return officialSdk.pay.checkout({
        sessionId: options.sessionId,
        amount: options.amount,
        currency: options.currency || 'USD',
        title: options.title || '180 Traffic Director',
        planCode: options.planCode,
        description: options.description,
        payServerUrl: baseUrl,
        returnUrl: options.returnUrl || (typeof window !== 'undefined' ? window.location.href : undefined),
        cancelUrl: options.cancelUrl || (typeof window !== 'undefined' ? window.location.href : undefined),
        clientId: options.clientId || process.env.NEXT_PUBLIC_180_CLIENT_ID,
        appName: '180 Traffic Director',
        uxMode: options.uxMode || 'popup',
        onSuccess: options.onSuccess,
        onError: options.onError,
        onCancel: options.onCancel,
      });
    }

    // Fallback path if CDN script is blocked: centered popup window with postMessage listener
    return new Promise((resolve, reject) => {
      const sid = options.sessionId;
      const query = [
        options.amount ? `amount=${encodeURIComponent(options.amount)}` : '',
        options.currency ? `currency=${encodeURIComponent(options.currency)}` : 'currency=USD',
        options.planCode ? `plan=${encodeURIComponent(options.planCode)}` : '',
        options.title ? `title=${encodeURIComponent(options.title || '180 Traffic Director')}` : '',
        'app=pay',
        'appName=' + encodeURIComponent('180 Traffic Director'),
        'ux_mode=' + encodeURIComponent(options.uxMode || 'popup'),
      ]
        .filter(Boolean)
        .join('&');

      const checkoutUrl = `${baseUrl}/checkout/${encodeURIComponent(sid)}${
        query ? `?${query}` : ''
      }`;

      const handleMessage = (event: MessageEvent) => {
        if (!event.data) return;
        const data =
          typeof event.data === 'string'
            ? (() => {
                try {
                  return JSON.parse(event.data);
                } catch (_) {
                  return null;
                }
              })()
            : event.data;
        if (!data) return;

        if (data.type === '180_PAY_SUCCESS' || data.type === '180_PAYMENT_SUCCESS') {
          window.removeEventListener('message', handleMessage);
          if (options.onSuccess) options.onSuccess(data);
          resolve(data);
        } else if (data.type === '180_PAY_ERROR' || data.type === '180_PAYMENT_ERROR') {
          window.removeEventListener('message', handleMessage);
          const err = new Error(
            data.error_description || data.error || data.message || 'Payment failed'
          );
          if (options.onError) options.onError(err);
          reject(err);
        } else if (
          data.type === '180_PAY_CLOSE' ||
          data.type === '180_PAYMENT_CLOSE' ||
          data.type === '180_MODAL_CLOSE'
        ) {
          window.removeEventListener('message', handleMessage);
          if (options.onCancel) options.onCancel();
          resolve(null);
        }
      };

      window.addEventListener('message', handleMessage);

      const width = 500;
      const height = 750;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;
      const popup = window.open(
        checkoutUrl,
        '180_pay_checkout',
        `width=${width},height=${height},left=${left},top=${top},scrollbars=yes`
      );

      if (!popup || popup.closed || typeof popup.closed === 'undefined') {
        window.removeEventListener('message', handleMessage);
        window.location.href = checkoutUrl;
      } else {
        const timer = setInterval(() => {
          if (popup.closed) {
            clearInterval(timer);
            window.removeEventListener('message', handleMessage);
            if (options.onCancel) options.onCancel();
          }
        }, 500);
      }
    });
  },

  openSubscriptionManager: (options: OneEightySubscriptionManagerOptions) => {
    const baseUrl = options.payServerUrl || getPayServerUrl();
    const manageUrl = `${baseUrl}/checkout/manage-subscription/${encodeURIComponent(options.subscriptionId)}`;

    const handleMessage = (event: MessageEvent) => {
      if (!event.data) return;
      const data =
        typeof event.data === 'string'
          ? (() => {
              try {
                return JSON.parse(event.data);
              } catch (_) {
                return null;
              }
            })()
          : event.data;
      if (!data) return;

      if (data.type === '180_SUB_CANCELLED' || data.type === '180_SUBSCRIPTION_CANCELLED') {
        window.removeEventListener('message', handleMessage);
        if (options.onCancelled) options.onCancelled();
      } else if (data.type === '180_SUB_CLOSE' || data.type === '180_MODAL_CLOSE') {
        window.removeEventListener('message', handleMessage);
        if (options.onClose) options.onClose();
      }
    };

    window.addEventListener('message', handleMessage);

    const width = 520;
    const height = 700;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    const popup = window.open(
      manageUrl,
      '180_subscription_manager',
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes`
    );

    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      window.location.href = manageUrl;
    }
  },
};
