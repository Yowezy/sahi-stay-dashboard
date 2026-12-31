import { Icon } from '../../components/Icon';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import type { OnboardingStatus } from '../../data/repositories/OnboardingRepository';
import {
  onboardingBlocksBotBookings,
  onboardingMissingGroups,
} from './onboardingSteps';

interface OnboardingIncompleteCardProps {
  status: OnboardingStatus;
  /** Owners see what is missing and can resume; reception only gets a generic notice. */
  isOwner: boolean;
  onResume?: () => void;
}

/**
 * Persistent dashboard card while establishment setup is incomplete. It is
 * rendered above every dashboard page and disappears once onboarding is
 * completed (activation), never by dismissing it.
 */
export function OnboardingIncompleteCard({
  status,
  isOwner,
  onResume,
}: OnboardingIncompleteCardProps) {
  if (status.completed) return null;

  const botBlocked = onboardingBlocksBotBookings(status);

  if (!isOwner) {
    return (
      <Card className="mb-5" role="status" aria-label="إعداد المنشأة غير مكتمل">
        <CardContent className="flex items-start gap-3">
          <Icon name="clock" size={20} />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-heading text-sm font-semibold">إعداد المنشأة غير مكتمل</p>
            <p className="text-xs leading-5 text-muted-foreground">
              تواصل مع صاحب الحساب عشان يكمل تسجيل المنشأة.
              {botBlocked ? ' البوت لا يستقبل الحجوزات حالياً.' : ''}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const missingGroups = onboardingMissingGroups(status);

  return (
    <Card className="mb-5" role="status" aria-label="إكمال تسجيل المنشأة">
      <CardContent className="flex flex-wrap items-start gap-3">
        <Icon name="warning" size={20} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="font-heading text-sm font-semibold">أكمل تسجيل المنشأة</p>
          {missingGroups.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs leading-5 text-muted-foreground">الناقص:</span>
              {missingGroups.map((group) => (
                <Badge key={group.key} variant="outline">
                  {group.label}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-xs leading-5 text-muted-foreground">
              كل الخطوات جاهزة، باقي التفعيل النهائي للمنشأة.
            </p>
          )}
          {botBlocked ? (
            <p className="text-xs leading-5 font-medium">
              البوت لا يستقبل الحجوزات حالياً. أكمل الناقص أعلاه عشان يبدأ يستقبلها.
            </p>
          ) : null}
        </div>
        <Button type="button" className="shrink-0" onClick={onResume}>
          أكمل التسجيل
        </Button>
      </CardContent>
    </Card>
  );
}
