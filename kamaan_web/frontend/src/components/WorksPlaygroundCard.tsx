import { PlaygroundHoverCard } from '@/components/PlaygroundHoverCard';
import { worksDetailPath } from '@/lib/slugify';
import { worksTypesToCsv, type WorksTypeValue } from '@/lib/worksTypes';

type WorksPlaygroundCardProps = {
  slug: string;
  title: string;
  categories?: string;
  mediaType: string;
  mediaUrl: string;
  types: WorksTypeValue[];
  comingSoon?: boolean;
};

export function WorksPlaygroundCard({
  slug,
  title,
  categories,
  mediaType,
  mediaUrl,
  types,
  comingSoon = false,
}: WorksPlaygroundCardProps) {
  return (
    <PlaygroundHoverCard
      to={comingSoon ? undefined : worksDetailPath(slug)}
      comingSoon={comingSoon}
      title={title}
      categories={categories}
      mediaType={mediaType}
      mediaUrl={mediaUrl}
      data-type={worksTypesToCsv(types)}
    />
  );
}
