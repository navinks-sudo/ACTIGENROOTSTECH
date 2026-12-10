import type { z } from 'zod';
import type { FileOut } from '../../../../shared/contract/library.ts';
import type { PersonDetail, PersonOut } from '../../../../shared/contract/people.ts';
import type { Link } from './model.ts';

export interface PersonData {
  detail: z.infer<typeof PersonDetail>;
  /** The people and links around this person: the whole tree where this kind of access can open it, otherwise only the people the page itself lists. */
  world: { people: PersonOut[]; links: Link[] };
  /** Every file in the space, to give the person's files a kind and a picture. Null when this kind of access cannot list files. */
  files: FileOut[] | null;
}
/** What this role may do here. The server decides every action; this only keeps the page from offering what it would refuse. */
export interface Can {
  edit: boolean;
  events: boolean;
  links: boolean;
  spellings: boolean;
  share: boolean;
  /** The Owner's switch for a person who may be alive. */
  open: boolean;
}
/** What every part of the page gets. */
export interface Part {
  data: PersonData;
  can: Can;
  reload: () => void;
}
