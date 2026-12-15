import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { proxySarExportDownload } from '@app-builder/server/sar';
import { hasSarGenerationEntitlement } from '@app-builder/services/entitlements';
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod/v4';

const paramsSchema = z.object({ sarId: z.uuid(), exportId: z.uuid() });

export const Route = createFileRoute('/ressources/sar/export/$sarId/$exportId')({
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
        return proxySarExportDownload({
          request,
          tokenService,
          sarId: parsed.data.sarId,
          exportId: parsed.data.exportId,
        });
      },
    },
  },
});
