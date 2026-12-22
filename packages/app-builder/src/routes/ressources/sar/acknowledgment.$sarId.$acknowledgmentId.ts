import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { proxySarAcknowledgmentDownload } from '@app-builder/server/sar';
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod/v4';

const paramsSchema = z.object({ sarId: z.uuid(), acknowledgmentId: z.uuid() });

export const Route = createFileRoute('/ressources/sar/acknowledgment/$sarId/$acknowledgmentId')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      GET: async ({ context: { tokenService }, params, request }) => {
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
