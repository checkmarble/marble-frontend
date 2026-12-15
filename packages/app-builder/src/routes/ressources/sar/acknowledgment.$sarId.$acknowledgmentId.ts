import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { proxySarAcknowledgmentDownload } from '@app-builder/server/sar';
import { hasSarGenerationEntitlement } from '@app-builder/services/entitlements';
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod/v4';

const paramsSchema = z.object({ sarId: z.uuid(), acknowledgmentId: z.uuid() });

export const Route = createFileRoute('/ressources/sar/acknowledgment/$sarId/$acknowledgmentId')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      GET: async ({ context: { entitlements, tokenService }, params, request }) => {
        if (!hasSarGenerationEntitlement(entitlements)) {
          return new Response(null, { status: 403 });
        }
        const parsed = paramsSchema.safeParse(params);
        if (!parsed.success) {
          return new Response(null, { status: 400 });
        }
        return proxySarAcknowledgmentDownload({
          request,
          tokenService,
          sarId: parsed.data.sarId,
          acknowledgmentId: parsed.data.acknowledgmentId,
        });
      },
    },
  },
});
