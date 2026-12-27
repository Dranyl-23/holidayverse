import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReportContentModal from '@/components/ui/ReportContentModal.vue';
import * as destinationsService from '@/services/destinationsService';

vi.mock('@/services/destinationsService', async () => {
  const actual = await vi.importActual<typeof destinationsService>(
    '@/services/destinationsService',
  );
  return {
    ...actual,
    submitContentReport: vi.fn(),
  };
});

const SAMPLE_TARGET = {
  targetType: 'wish' as const,
  publicId: '01JFV2026WSH00000000000001',
  itemLabel: 'Public Wish',
  previewText: 'Wishing everyone peace and bright mornings.',
};

describe('ReportContentModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks accidental or empty submission until the user selects a reason', async () => {
    const wrapper = mount(ReportContentModal, {
      props: { target: SAMPLE_TARGET },
    });

    await wrapper.find('form').trigger('submit');

    expect(destinationsService.submitContentReport).not.toHaveBeenCalled();
    expect(wrapper.find('[role="alert"]').text()).toContain('Please choose a reason');
    wrapper.unmount();
  });

  it('requires a brief explanation when "Something else" (other) is chosen', async () => {
    const wrapper = mount(ReportContentModal, {
      props: { target: SAMPLE_TARGET },
    });

    await wrapper.find('input[value="other"]').setValue(true);
    await wrapper.find('textarea').setValue('hi');
    await wrapper.find('form').trigger('submit');

    expect(destinationsService.submitContentReport).not.toHaveBeenCalled();
    expect(wrapper.find('[role="alert"]').text()).toContain('at least 6 characters');
    wrapper.unmount();
  });

  it('submits selected reason_code and optional moderator details, then emits submitted', async () => {
    const mockReceipt = {
      public_id: '01JFV2026RPT00000000000009',
      status: 'open',
      message: 'Thank you. Your report has been recorded for moderator review.',
    };
    vi.mocked(destinationsService.submitContentReport).mockResolvedValueOnce(mockReceipt);

    const wrapper = mount(ReportContentModal, {
      props: { target: SAMPLE_TARGET },
    });

    await wrapper.find('input[value="spam"]').setValue(true);
    await wrapper.find('textarea').setValue('Contains repeated promotional links.');
    await wrapper.find('form').trigger('submit');
    await vi.waitFor(() => {
      expect(wrapper.emitted('submitted')).toBeTruthy();
    });

    expect(destinationsService.submitContentReport).toHaveBeenCalledWith({
      target_type: 'wish',
      target_public_id: SAMPLE_TARGET.publicId,
      reason_code: 'spam',
      details: 'Contains repeated promotional links.',
    });
    expect(wrapper.emitted('submitted')?.[0]?.[0]).toEqual({
      publicId: SAMPLE_TARGET.publicId,
      receipt: mockReceipt,
    });
    wrapper.unmount();
  });

  it('emits close cleanly when Escape is pressed without submitting', async () => {
    const wrapper = mount(ReportContentModal, {
      props: { target: SAMPLE_TARGET },
    });

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(wrapper.emitted('close')).toBeTruthy();
    expect(destinationsService.submitContentReport).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});
