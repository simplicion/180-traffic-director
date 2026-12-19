(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  function readCookie(name) {
    try {
      var escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var m = document.cookie.match(new RegExp('(?:^|;\\s*)' + escaped + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : '';
    } catch (_) {
      return '';
    }
  }

  function readParentAttribution() {
    var out = {
      eventSourceUrl: window.location.href,
      referrer: document.referrer || '',
      fbp: readCookie('_fbp'),
      fbc: readCookie('_fbc'),
      fbclid: '',
      utmSource: '',
      utmMedium: '',
      utmCampaign: '',
      utmContent: '',
      utmTerm: ''
    };
    try {
      var sp = new URLSearchParams(window.location.search);
      out.fbclid = sp.get('fbclid') || '';
      out.utmSource = sp.get('utm_source') || '';
      out.utmMedium = sp.get('utm_medium') || '';
      out.utmCampaign = sp.get('utm_campaign') || '';
      out.utmContent = sp.get('utm_content') || '';
      out.utmTerm = sp.get('utm_term') || '';
      if (!out.fbc && out.fbclid) {
        out.fbc = 'fb.1.' + Date.now() + '.' + out.fbclid;
      }
    } catch (_) {}
    return out;
  }

  function getTargetScript() {
    if (document.currentScript) return document.currentScript;
    var all = document.querySelectorAll('script[data-form-slug]');
    for (var i = 0; i < all.length; i++) {
      if (!all[i].getAttribute('data-td-mounted')) return all[i];
    }
    return null;
  }

  function mountScript(scriptEl) {
    if (!scriptEl || scriptEl.getAttribute('data-td-mounted') === '1') return;
    var slug = (scriptEl.getAttribute('data-form-slug') || '').trim();
    if (!slug) return;
    scriptEl.setAttribute('data-td-mounted', '1');

    var appOrigin = '';
    try {
      appOrigin = (scriptEl.getAttribute('data-app-origin') || new URL(scriptEl.src).origin).replace(/\/+$/, '');
    } catch (_) {
      appOrigin = window.location.origin;
    }

    var targetSelector = scriptEl.getAttribute('data-target') || '#form-container-' + slug;
    var container = document.querySelector(targetSelector);
    if (!container) {
      container = document.createElement('div');
      container.id = 'form-container-' + slug;
      if (scriptEl.parentNode) {
        scriptEl.parentNode.insertBefore(container, scriptEl);
      } else {
        document.body.appendChild(container);
      }
    }

    var attr = readParentAttribution();
    var query = new URLSearchParams({ embed: 'true' });
    if (attr.fbclid) query.set('fbclid', attr.fbclid);
    if (attr.utmSource) query.set('utm_source', attr.utmSource);
    if (attr.utmMedium) query.set('utm_medium', attr.utmMedium);
    if (attr.utmCampaign) query.set('utm_campaign', attr.utmCampaign);

    var iframe = document.createElement('iframe');
    iframe.src = appOrigin + '/f/' + encodeURIComponent(slug) + '?' + query.toString();
    iframe.style.width = '100%';
    iframe.style.minHeight = (scriptEl.getAttribute('data-height') || '560') + 'px';
    iframe.style.border = 'none';
    iframe.style.borderRadius = '12px';
    iframe.style.overflow = 'hidden';
    iframe.style.display = 'block';
    iframe.setAttribute('loading', 'lazy');
    iframe.setAttribute('title', '180 Form');
    iframe.setAttribute('allow', 'camera; microphone; autoplay; encrypted-media');

    container.innerHTML = '';
    container.appendChild(iframe);

    iframe.addEventListener('load', function () {
      try {
        if (iframe.contentWindow) {
          iframe.contentWindow.postMessage(
            {
              type: '180workspace:form:parent_context',
              slug: slug,
              context: readParentAttribution()
            },
            appOrigin
          );
        }
      } catch (_) {}
    });

    if (!window.__tdFormEmbedListenerAttached) {
      window.__tdFormEmbedListenerAttached = true;
      window.__tdFormDedupEvents = window.__tdFormDedupEvents || {};

      window.addEventListener('message', function (ev) {
        if (!ev || !ev.data || typeof ev.data !== 'object') return;
        if (ev.data.type === '180workspace:form:resize' && ev.data.slug && ev.data.height) {
          var targetContainer = document.querySelector('#form-container-' + ev.data.slug);
          var frame = targetContainer && targetContainer.querySelector('iframe');
          if (frame) {
            frame.style.height = Math.max(320, Number(ev.data.height) || 560) + 'px';
          }
          return;
        }

        if (ev.data.type === '180workspace:form:submitted') {
          var d = ev.data;
          var evtId = String(d.eventId || '');
          if (evtId && window.__tdFormDedupEvents[evtId]) return;
          if (evtId) window.__tdFormDedupEvents[evtId] = true;

          var eventName = d.eventName || 'Lead';
          var customData = d.customData || {};
          var fbPayload = {};
          if (customData.currency) fbPayload.currency = customData.currency;
          if (typeof customData.value === 'number' && isFinite(customData.value)) {
            fbPayload.value = customData.value;
          }
          if (customData.orderId) fbPayload.order_id = customData.orderId;
          if (customData.contentName) fbPayload.content_name = customData.contentName;

          if (typeof window.fbq !== 'function' && d.pixelId) {
            var cleanPid = String(d.pixelId).replace(/[^0-9]/g, '');
            if (cleanPid) {
              !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
              window.fbq('init', cleanPid);
            }
          }

          if (typeof window.fbq === 'function') {
            try {
              window.fbq('track', eventName, fbPayload, evtId ? { eventID: evtId } : undefined);
            } catch (_) {}
          }

          if (typeof window.gtag === 'function') {
            try {
              window.gtag('event', eventName === 'Lead' ? 'generate_lead' : eventName, {
                event_category: '180_form',
                event_label: d.slug || '',
                value: fbPayload.value,
                currency: fbPayload.currency
              });
            } catch (_) {}
          }

          try {
            window.dispatchEvent(new CustomEvent('180workspace:form:submitted', { detail: d }));
          } catch (_) {}
        }
      });
    }
  }

  var initial = getTargetScript();
  if (initial) {
    mountScript(initial);
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      var pending = document.querySelectorAll('script[data-form-slug]');
      for (var i = 0; i < pending.length; i++) {
        mountScript(pending[i]);
      }
    });
  }
})();
