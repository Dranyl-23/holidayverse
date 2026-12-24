import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import HvSelect from '@/components/ui/HvSelect.vue';
import HvRangeSlider from '@/components/ui/HvRangeSlider.vue';
import HvDateTimePicker from '@/components/ui/HvDateTimePicker.vue';

describe('Custom Editorial Evergreen UI controls', () => {
  it('HvSelect opens listbox, navigates with keyboard, and emits updated value', async () => {
    const wrapper = mount(HvSelect, {
      props: {
        modelValue: 'all',
        ariaLabel: 'Filter type',
        options: [
          { value: 'all', label: 'All Types' },
          { value: 'wish', label: 'Wishes' },
          { value: 'memory', label: 'Public Memories' },
        ],
      },
      global: {
        stubs: { Teleport: true },
      },
    });

    const trigger = wrapper.get('button[role="combobox"]');
    expect(trigger.text()).toContain('All Types');
    expect(trigger.attributes('aria-expanded')).toBe('false');

    await trigger.trigger('click');
    expect(trigger.attributes('aria-expanded')).toBe('true');
    expect(wrapper.findAll('li[role="option"]')).toHaveLength(3);

    await trigger.trigger('keydown', { key: 'ArrowDown' });
    await trigger.trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['wish']);
    expect(wrapper.emitted('change')?.[0]).toEqual(['wish']);
    expect(trigger.attributes('aria-expanded')).toBe('false');
  });

  it('HvRangeSlider updates visual fill width and emits numeric value on input', async () => {
    const wrapper = mount(HvRangeSlider, {
      props: {
        modelValue: 40,
        min: 0,
        max: 100,
        accent: 'ember',
        ariaLabel: 'Fireplace volume',
      },
    });

    expect(wrapper.get('.hv-range-fill').attributes('style')).toContain('width: 40%');

    const input = wrapper.get('input[type="range"]');
    await input.setValue('75');

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([75]);
    expect(wrapper.emitted('input')?.[0]).toEqual([75]);
  });

  it('HvDateTimePicker renders friendly PH time label and applies quick date presets', async () => {
    const wrapper = mount(HvDateTimePicker, {
      props: {
        modelValue: '2027-01-01T00:00',
      },
      global: {
        stubs: { Teleport: true },
      },
    });

    const trigger = wrapper.get('.hv-dt-trigger');
    expect(trigger.text()).toContain('Jan 1, 2027 · 12:00 AM (PH Time)');

    await trigger.trigger('click');
    const presets = wrapper.findAll('.hv-dt-preset');
    expect(presets.length).toBeGreaterThanOrEqual(3);

    await presets[2]?.trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['2027-12-25T00:00']);
  });
});
