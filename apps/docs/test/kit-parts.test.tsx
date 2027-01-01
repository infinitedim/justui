import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { KIT_PARTS, KitPart } from '@/components/runner-kit/kit-part';
import { KitButton } from '@/components/runner-kit/kit-actions';
import { KitTable } from '@/components/runner-kit/kit-data';
import { KitInput } from '@/components/runner-kit/kit-fields';
import { KitSlider } from '@/components/runner-kit/kit-range';
import { KitCheckbox, KitSwitch } from '@/components/runner-kit/kit-selection';
import { KitToast } from '@/components/runner-kit/kit-surfaces';
import { kitTranslations } from '@/lib/constants/kit-translations';
import { PART_SLUGS } from '@/lib/constants/parts';

const t = kitTranslations.en;

function renderPart(slug: string) {
  return render(
    <div data-testid="stage" className="preset-default">
      <KitPart slug={slug} t={t} uid={`test-${slug}`} />
    </div>
  );
}

describe('runner kit', () => {
  it('has a demo for exactly the public registry parts', () => {
    expect(Object.keys(KIT_PARTS).toSorted()).toEqual(
      [...PART_SLUGS].toSorted()
    );
  });

  it.each([...PART_SLUGS])('renders %s with visible content', (slug) => {
    renderPart(slug);
    const stage = screen.getByTestId('stage');
    expect(stage.childElementCount).toBeGreaterThan(0);
  });

  it('renders nothing for an unknown slug', () => {
    renderPart('shared');
    expect(screen.getByTestId('stage').childElementCount).toBe(0);
  });

  it('uses a native switch and checkbox the keyboard can toggle', () => {
    renderPart('switch');
    const toggle = screen.getByRole('switch', { name: 'Wi-Fi' });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    renderPart('checkbox');
    const checkbox = screen.getByRole('checkbox', { name: t.remember });
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();
  });

  it('uses a native range for the slider', () => {
    renderPart('slider');
    const slider = screen.getByRole('slider', { name: 'Volume' });
    fireEvent.change(slider, { target: { value: '30' } });
    expect(slider).toHaveValue('30');
    expect(slider).toHaveAttribute('aria-valuetext', '30%');
  });

  it('moves the selected tab with the arrow keys', () => {
    renderPart('tabs');
    const [first, second] = screen.getAllByRole('tab');
    expect(first).toHaveAttribute('aria-selected', 'true');
    if (!first || !second) throw new Error('missing tabs');
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(second).toHaveAttribute('aria-selected', 'true');
    expect(second).toHaveAttribute('tabindex', '0');
  });

  it('flags an invalid project name with an icon message and aria-invalid', () => {
    renderPart('input');
    const field = screen.getByLabelText('Project name');
    expect(field).toHaveAttribute('aria-invalid', 'false');
    fireEvent.change(field, { target: { value: 'My App' } });
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(t.badProject)).toBeInTheDocument();
  });

  it('toggles aria-pressed on the toggle', () => {
    renderPart('toggle');
    const bold = screen.getByRole('button', { name: 'Bold' });
    expect(bold).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(bold);
    expect(bold).toHaveAttribute('aria-pressed', 'false');
  });

  it('selects a three-day range in the date range picker', () => {
    renderPart('date-range-picker');
    const group = screen.getByRole('group', { name: t.daysLabel });
    fireEvent.click(within(group).getByRole('button', { name: '14' }));
    const pressed = within(group)
      .getAllByRole('button')
      .filter((day) => day.getAttribute('aria-pressed') === 'true')
      .map((day) => day.textContent);
    expect(pressed).toEqual(['14', '15', '16']);
  });

  it('gives destructive buttons the danger part classes', () => {
    render(<KitButton variant="destructive">Discard</KitButton>);
    expect(screen.getByRole('button', { name: 'Discard' }).className).toMatch(
      /--ip-part-danger-bg/
    );
  });
});

describe('runner kit controls owned by a parent', () => {
  it.each([
    ['switch', KitSwitch],
    ['checkbox', KitCheckbox],
  ] as const)(
    'shares checked state between two %s instances',
    (role, Control) => {
      function Pair() {
        const [checked, setChecked] = useState(false);
        return (
          <>
            <Control
              label="First"
              checked={checked}
              onCheckedChange={setChecked}
            />
            <Control
              label="Second"
              checked={checked}
              onCheckedChange={setChecked}
            />
          </>
        );
      }

      render(<Pair />);
      const first = screen.getByRole(role, { name: 'First' });
      const second = screen.getByRole(role, { name: 'Second' });
      expect(first).not.toBeChecked();
      expect(second).not.toBeChecked();
      fireEvent.click(first);
      expect(second).toBeChecked();
      fireEvent.click(second);
      expect(first).not.toBeChecked();
    }
  );

  it('validates an empty controlled input and follows parent updates', () => {
    const onValueChange = vi.fn();
    const props = {
      label: t.sendTo,
      rule: 'email',
      type: 'email',
      errorMessage: t.badEmail,
      onValueChange,
    } as const;
    const { rerender } = render(<KitInput {...props} value="" />);
    const input = screen.getByRole('textbox', { name: t.sendTo });

    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(t.badEmail);
    fireEvent.change(input, { target: { value: 'team@example.com' } });
    expect(onValueChange).toHaveBeenCalledWith('team@example.com');
    expect(input).toHaveValue('');

    rerender(<KitInput {...props} value="team@example.com" />);
    expect(input).toHaveValue('team@example.com');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).not.toHaveAttribute('aria-describedby');
  });
});

describe('runner kit slider values owned by a parent', () => {
  it('shows a controlled slider at zero and follows the parent value', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <KitSlider label={t.volume} value={0} onValueChange={onValueChange} />
    );
    const slider = screen.getByRole('slider', { name: t.volume });

    expect(slider).toHaveValue('0');
    expect(slider).toHaveAttribute('aria-valuetext', '0%');
    fireEvent.change(slider, { target: { value: '30' } });
    expect(onValueChange).toHaveBeenCalledWith(30);
    expect(slider).toHaveValue('0');

    rerender(
      <KitSlider label={t.volume} value={30} onValueChange={onValueChange} />
    );
    expect(slider).toHaveValue('30');
    expect(slider).toHaveAttribute('aria-valuetext', '30%');
    expect(screen.getByText('30%')).toBeVisible();
  });

  it.each([
    [120, 100],
    [-1, 0],
    [13.6, 14],
    [Number.NaN, 60],
  ])(
    'keeps range and value text in sync for parent value %s',
    (value, display) => {
      render(
        <KitSlider label={t.volume} value={value} onValueChange={vi.fn()} />
      );
      const slider = screen.getByRole('slider', { name: t.volume });
      expect(slider).toHaveValue(String(display));
      expect(slider).toHaveAttribute('aria-valuetext', `${display}%`);
      expect(screen.getByText(`${display}%`)).toBeVisible();
    }
  );
});

describe('runner kit toast tones', () => {
  it('keeps the default success surface and supports a warning surface', () => {
    const { rerender } = render(
      <KitToast title={t.saved} body={t.savedBody} />
    );
    const status = screen.getByRole('status');
    expect(status).toHaveClass('bg-ip-raised');
    expect(within(status).getByText(t.saved)).toHaveClass('text-ip-success');

    rerender(
      <KitToast title="Digest is off" body="Turn it on." tone="warning" />
    );
    expect(status).toHaveClass('bg-ip-warning-tint');
    expect(status).not.toHaveClass('bg-ip-raised');
    expect(within(status).getByText('Digest is off')).toHaveClass(
      'text-ip-warning'
    );
    expect(status.querySelector('svg')).toHaveClass('lucide-triangle-alert');
    expect(status.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

it('keeps table values in the UI font with tabular numbers', () => {
  render(<KitTable columns={['Name', 'Total']} rows={[['Order', '48']]} />);
  expect(screen.getByRole('cell', { name: 'Order' })).not.toHaveClass(
    'font-mono'
  );
  expect(screen.getByRole('cell', { name: '48' })).toHaveClass('tabular-nums');
});
