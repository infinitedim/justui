import { contrastRules, roles } from '@/lib/tokens.generated';

type Role = keyof typeof roles.light;
type Mode = keyof typeof roles;
interface Labels {
  role: string;
  light: string;
  dark: string;
  contrast: string;
  noRule: string;
}

function isRole(value: string): value is Role {
  return Object.hasOwn(roles.light, value);
}

const roleNames = Object.keys(roles.light).filter(isRole);

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const srgb = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  const [red = 0, green = 0, blue = 0] = channels;
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

const rulesByRole = new Map<Role, Array<Role>>();
for (const rule of contrastRules) {
  const fg = rule.fg;
  if (!isRole(fg)) continue;
  for (const bg of rule.on) {
    if (!isRole(bg)) continue;
    rulesByRole.set(fg, [...(rulesByRole.get(fg) ?? []), bg]);
    rulesByRole.set(bg, [...(rulesByRole.get(bg) ?? []), fg]);
  }
}

function minimumRatio(role: Role, mode: Mode): string | undefined {
  const pairings = rulesByRole.get(role);
  if (!pairings?.length) return;
  const base = luminance(roles[mode][role]);
  const minimum = Math.min(
    ...pairings.map((paired) => {
      const adjacent = luminance(roles[mode][paired]);
      return (
        (Math.max(base, adjacent) + 0.05) / (Math.min(base, adjacent) + 0.05)
      );
    })
  );
  return minimum.toFixed(2);
}

/** Shows the generated warm palette and measured contrast in each mode. */
export function ColorRoleTable({
  labels = {
    role: 'Role',
    light: 'Light',
    dark: 'Dark',
    contrast: 'Lowest paired contrast',
    noRule: 'No declared pairing',
  },
}: {
  labels?: Labels;
}) {
  return (
    <div
      role="region"
      aria-label={labels.contrast}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard users must be able to scroll the table on narrow screens.
      tabIndex={0}
      className="overflow-x-auto"
    >
      <table className="bg-card">
        <caption>{labels.contrast}</caption>
        <thead className="bg-sunken">
          <tr>
            <th scope="col">{labels.role}</th>
            <th scope="col">{labels.light}</th>
            <th scope="col">{labels.dark}</th>
          </tr>
        </thead>
        <tbody>
          {roleNames.map((role) => (
            <tr key={role} className="border-border-subtle border-b">
              <th scope="row">
                <code>{role}</code>
              </th>
              <RoleValue role={role} mode="light" noRule={labels.noRule} />
              <RoleValue role={role} mode="dark" noRule={labels.noRule} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RoleValue({
  role,
  mode,
  noRule,
}: {
  role: Role;
  mode: Mode;
  noRule: string;
}) {
  const color = roles[mode][role];
  const ratio = minimumRatio(role, mode);
  return (
    <td>
      <span
        aria-hidden="true"
        className="border-border-subtle me-2 inline-block size-4 rounded-sm border align-middle"
        style={{ backgroundColor: color }}
      />
      <code>{color}</code>
      <span className="text-tertiary block tabular-nums">
        {ratio ? `${ratio}:1` : noRule}
      </span>
    </td>
  );
}
