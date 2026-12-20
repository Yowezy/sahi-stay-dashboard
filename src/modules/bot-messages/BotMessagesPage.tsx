import { PageHeader } from '../../components/PageHeader';
import { BotMessagesSection } from './BotMessagesSection';

export function BotMessagesPage() {
  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="الردود التلقائية"
        title="رسائل البوت"
        description="عدّل نصوص الردود الأساسية للبوت وحدّثها دون التأثير على منطق الحجوزات."
      />
      <BotMessagesSection />
    </div>
  );
}
