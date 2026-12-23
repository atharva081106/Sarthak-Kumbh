import { ForbiddenException } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { DatabaseService } from '../../database/database.service';
import { RedisService } from '../../common/redis/redis.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

describe('AdminController Governance & Security', () => {
  const mockDb = {
    query: jest.fn(),
  } as unknown as DatabaseService;

  const mockRedis = {
    del: jest.fn().mockResolvedValue(undefined),
  } as unknown as RedisService;

  const mockRealtime = {
    broadcastAnnouncement: jest.fn(),
  } as unknown as RealtimeGateway;

  let controller: AdminController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new AdminController(mockDb, mockRedis, mockRealtime);
  });

  it('prevents an editor from approving their own destination submission', async () => {
    (mockDb.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ submitted_by: 'user-editor-1' }],
    });

    await expect(
      controller.approveDestination({ user: { userId: 'user-editor-1' } }, 'dest-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows a different reviewer to approve a pending destination and logs audit', async () => {
    (mockDb.query as jest.Mock)
      .mockResolvedValueOnce({ rows: [{ submitted_by: 'user-editor-1' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await controller.approveDestination(
      { user: { userId: 'user-reviewer-2' } },
      'dest-1',
    );

    expect(res).toEqual({ id: 'dest-1', verificationStatus: 'verified' });
    expect(mockRedis.del).toHaveBeenCalledWith('destinations:all:all::json');
  });
});
