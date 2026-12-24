import { useData } from '../../app/DataProvider';
import { useAuthOptional } from '../../app/AuthProvider';
import { moreNavIds } from '../../app/navigation';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { ROUTES } from '../../app/routes';

export function MorePage() {
  const { repositories } = useData();
  const auth = useAuthOptional();
  const ids = moreNavIds(repositories.capabilities);

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="إدارة المنشأة"
        title="المزيد"
        description="الشقق والفريق وربط واتساب ورسائل البوت والإعدادات والحساب."
      />
      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="p-0">
          <ul className="flex flex-col" role="list" aria-label="أقسام إضافية">
            {ids.map((id) => {
              const route = ROUTES.find((candidate) => candidate.id === id);
              if (!route) return null;
              return (
                <li key={route.id} className="border-b last:border-b-0">
                  <a
                    href={`#${route.path}`}
                    className="more-row flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                  >
                    <span className="more-icon grid size-10 shrink-0 place-items-center bg-muted" aria-hidden="true">
                      <Icon name={route.icon} size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block text-sm font-semibold">{route.label}</strong>
                      <span className="block truncate text-xs text-muted-foreground">
                        {route.description}
                      </span>
                    </span>
                    <span aria-hidden="true">←</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
      {auth ? (
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          onClick={() => {
            void auth.logout();
          }}
        >
          تسجيل الخروج
        </Button>
      ) : null}
    </div>
  );
}
