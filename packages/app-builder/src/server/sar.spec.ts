import { type TokenService } from 'marble-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { proxySarExportDownload } from './sar';

vi.mock('@app-builder/utils/environment', () => ({ getServerEnv: () => 'https://api.marble.test' }));

const tokenService: TokenService<string> = {
  getToken: async () => 'test-token',
  getUpdate: () => ({ status: false, marbleToken: null, refreshToken: null }),
  refreshToken: async () => 'refreshed-token',
  tokenUpdated: false,
};

afterEach(() => vi.unstubAllGlobals());

describe('proxySarExportDownload', () => {
  it('streams the export with its content type and falls back when upstream omits headers', async () => {
    const xml = '<?xml version="1.0"?><declaration/>';
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(xml));
        controller.close();
      },
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(stream, {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Content-Disposition': 'attachment; filename="tracfin-1.xml"',
          },
        }),
      )
      .mockResolvedValueOnce(new Response(new TextEncoder().encode('<xml/>'), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const request = new Request('https://app.marble.test/ressources/sar/export/sar-1/exp-1');
    const first = await proxySarExportDownload({ request, tokenService, sarId: 'sar-1', exportId: 'exp-1' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.marble.test/sar-declarations/sar-1/exports/exp-1/download',
      expect.objectContaining({ headers: expect.any(Headers) }),
    );
    expect(first.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
    expect(first.headers.get('Content-Disposition')).toBe('attachment; filename="tracfin-1.xml"');
    expect(await first.text()).toBe(xml);

    const fallback = await proxySarExportDownload({ request, tokenService, sarId: 'sar-1', exportId: 'exp-2' });
    expect(fallback.headers.get('Content-Type')).toBe('application/xml');
    expect(fallback.headers.get('Content-Disposition')).toBe('attachment; filename="sar-export-exp-2.xml"');
  });
});
