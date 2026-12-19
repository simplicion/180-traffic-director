import { prisma } from '@workspace/db';
import { FormsService, LinkedPixelDispatchInput } from '@workspace/advertising';
import { CapiDispatcherService } from '@workspace/traffic-director';

let bridgeRegistered = false;

/**
 * Connects 180 Forms submissions directly to the linked Traffic Director Project Link's
 * Pixel Manager (Meta Pixel + CAPI + Google Ads Enhanced Conversions + TrafficPixelLog).
 */
export function registerFormLinkedPixelBridge(): void {
  if (bridgeRegistered) return;
  bridgeRegistered = true;

  FormsService.registerLinkedPixelDispatcher(async (input: LinkedPixelDispatchInput) => {
    const link = await prisma.trafficLink.findUnique({
      where: { id: input.linkId },
      select: { id: true, slug: true, fallbackUrl: true },
    });

    if (!link) {
      return {
        success: false,
        capiFired: false,
        error: 'Linked Traffic Director project no longer exists.',
      };
    }

    const result = await CapiDispatcherService.ingestAndDispatch({
      slug: link.slug,
      eventName: input.eventName || 'Lead',
      eventId: input.eventId,
      eventSourceUrl: input.eventSourceUrl || link.fallbackUrl || `https://180trafficdirector.pro/f/${input.formSlug}`,
      customData: {
        currency: input.customData.currency || 'INR',
        ...(typeof input.customData.value === 'number' ? { value: input.customData.value } : {}),
        ...(input.customData.order_id ? { order_id: input.customData.order_id } : {}),
        content_name: input.customData.content_name || input.formTitle,
        content_category: '180_form_submission',
      },
      userData: input.userData,
      clientIp: input.ipAddress,
      userAgent: input.userAgent,
      browserFired: Boolean(input.browserFired),
      deliverySource: input.browserFired ? 'form_hybrid' : 'form_capi',
    });

    return {
      success: result.success,
      capiFired: result.capiFired,
      eventsReceived: result.eventsReceived,
      latencyMs: result.latencyMs,
      error: result.error,
    };
  });
}
