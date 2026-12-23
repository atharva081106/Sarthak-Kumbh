import { AssistantController } from './assistant.controller';
import { DatabaseService } from '../../database/database.service';

describe('AssistantController Guardrails (PRD Module J)', () => {
  const mockDb = {
    query: jest.fn(),
  } as unknown as DatabaseService;

  let controller: AssistantController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new AssistantController(mockDb);
  });

  it('escalates emergency queries directly to verified 112/108 contacts', async () => {
    (mockDb.query as jest.Mock).mockResolvedValueOnce({
      rows: [{ name_en: 'National Emergency', phone_number: '112', address: 'State Centre' }],
    });

    const res = await controller.askAssistant({ query: 'I need an ambulance near Ramkund' });
    expect(res.mode).toBe('emergency_escalation');
    expect(res.emergencyContacts?.[0].phone_number).toBe('112');
  });

  it('never fabricates schedules when no verified records match', async () => {
    (mockDb.query as jest.Mock)
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await controller.askAssistant({ query: 'nonexistent midnight express' });
    expect(res.mode).toBe('unverified_fallback');
    expect(res.sources).toEqual([]);
  });
});
