import type { ReactNode } from 'react';
import type { FeatureDetail } from '../../../shared/contract/features.ts';
import { t } from '../messages.ts';
import {
  DuplicatesBody,
  FaceBody,
  GedcomBody,
  PeopleList,
  PrivacyBody,
  SearchBody,
  SpellingsBody,
  TimelineBody,
  TreeBody,
} from './people.tsx';
import { BrowseBody, ExportBody, HistoryBody, ItemsBody, OriginalBody, QueueBody, SpaceBody } from './library.tsx';
import { ShareBody } from './share.tsx';
import { UploadPanel } from './upload.tsx';
import { ScanCoach } from '../features/tools/ScanCoach.tsx';
import { Glance } from '../features/family/Glance.tsx';
import { Intake } from '../features/family/Intake.tsx';
import { Banner, Card } from '../ui.tsx';
import { Link, useRoute } from '../router.tsx';

/** The screens that are built for real. The ones that need the AI engine say so beside the part that needs it. */
export default function Dedicated({ d }: { d: FeatureDetail }): ReactNode {
  const { query } = useRoute();
  switch (d.feature.component) {
    case 'scancoach':
      return <ScanCoach />;
    case 'upload':
      return (
        <Card>
          <UploadPanel onDone={() => undefined} />
          <p className="hint" style={{ marginTop: 12 }}>
            <Link to="/app/tools/156">{t('upload.seeAll')}</Link>
          </p>
        </Card>
      );
    case 'people':
    case 'links':
      return <PeopleList />;
    case 'spellings':
      return <SpellingsBody />;
    case 'tree':
      return <TreeBody />;
    case 'duplicates':
      return (
        <>
          <DuplicatesBody />
          <Banner tone="info">
            <b>{t('status.builtExceptAi')}.</b> {t('dup.ai')}
          </Banner>
        </>
      );
    case 'timeline':
      return <TimelineBody />;
    case 'privacy':
      return <PrivacyBody />;
    case 'face':
      return <FaceBody />;
    case 'gedcom':
      return <GedcomBody d={d} />;
    case 'intake':
      return <Intake studio={false} />;
    case 'glance':
      return <Glance />;
    case 'search':
      return <SearchBody initial={query.get('q') ?? ''} />;
    case 'share':
      return <ShareBody />;
    case 'history':
      return <HistoryBody />;
    case 'items':
      return <ItemsBody d={d} />;
    case 'space':
      return <SpaceBody />;
    case 'original':
      return <OriginalBody />;
    case 'exportall':
      return <ExportBody d={d} />;
    case 'queue':
      return <QueueBody />;
    case 'browse':
      return <BrowseBody />;
    default:
      return <Banner tone="warn">{t('feature.noScreen')}</Banner>;
  }
}
