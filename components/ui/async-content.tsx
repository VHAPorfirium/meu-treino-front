import type { ReactNode } from 'react';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { ErrorState, LoadingState } from './screen-states';

/** Mostra carregando, erro com "tentar de novo" ou o conteúdo, conforme o recurso. */
export function AsyncContent<Data>({
  resource,
  errorTitle,
  isInline = false,
  children,
}: {
  resource: AsyncResource<Data>;
  errorTitle: string;
  isInline?: boolean;
  children: (data: Data) => ReactNode;
}) {
  if (resource.data !== null) return <>{children(resource.data)}</>;
  if (resource.hasFailed) {
    return (
      <ErrorState title={errorTitle} onRetry={() => void resource.reload()} isInline={isInline} />
    );
  }
  return <LoadingState isInline={isInline} />;
}
