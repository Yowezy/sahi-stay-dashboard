export const MEMBERSHIP_ROLE_LABELS: Record<string, string> = {
  owner: 'صاحب المنشأة',
  reception: 'الاستقبال',
};

export function membershipRoleLabel(role: string): string {
  return MEMBERSHIP_ROLE_LABELS[role] ?? role;
}
