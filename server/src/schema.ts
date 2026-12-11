// One migration per entry. Never edit an applied entry; add a new one.
export const MIGRATIONS: string[] = [
  `
-- Reference data: seeded from the design files by "npm run seed". Nothing here is written by the running app.
CREATE TABLE roles(key TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('customer','guest','support')), rank INTEGER NOT NULL, label_individual TEXT NOT NULL, label_studio TEXT NOT NULL);
CREATE TABLE role_verbs(role TEXT NOT NULL REFERENCES roles(key), verb TEXT NOT NULL, PRIMARY KEY(role, verb));
CREATE TABLE levels(key TEXT PRIMARY KEY, rank INTEGER NOT NULL);
CREATE TABLE level_actions(level TEXT NOT NULL REFERENCES levels(key), action TEXT NOT NULL, outcome TEXT NOT NULL CHECK(outcome IN ('allow','limited','request','deny')), PRIMARY KEY(level, action));
CREATE TABLE classes(key TEXT PRIMARY KEY, label TEXT NOT NULL, approver TEXT NOT NULL, audited TEXT NOT NULL, private_rule TEXT NOT NULL, locked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE class_defaults(class_key TEXT NOT NULL REFERENCES classes(key), role TEXT NOT NULL REFERENCES roles(key), level TEXT NOT NULL REFERENCES levels(key), detail TEXT NOT NULL, PRIMARY KEY(class_key, role));
CREATE TABLE features(no INTEGER PRIMARY KEY, name TEXT NOT NULL, module TEXT NOT NULL, area TEXT NOT NULL, home TEXT NOT NULL, tag TEXT NOT NULL CHECK(tag IN ('Ready','Preview','Later')), arch_status TEXT NOT NULL,
  class_key TEXT NOT NULL REFERENCES classes(key), route TEXT NOT NULL, s11 TEXT NOT NULL, s12 TEXT NOT NULL, s13 TEXT NOT NULL, title TEXT NOT NULL, subtitle TEXT NOT NULL,
  archetype TEXT NOT NULL, component TEXT NOT NULL, ai INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('built','built_except_ai','not_built')), status_note TEXT NOT NULL,
  endpoints TEXT NOT NULL, tests TEXT NOT NULL, spec TEXT NOT NULL, studio TEXT NOT NULL);
CREATE TABLE feature_permissions(feature_no INTEGER NOT NULL REFERENCES features(no), role TEXT NOT NULL REFERENCES roles(key), level TEXT NOT NULL REFERENCES levels(key), detail TEXT NOT NULL, src TEXT NOT NULL, PRIMARY KEY(feature_no, role));
CREATE TABLE platform_permissions(key TEXT NOT NULL, role TEXT NOT NULL REFERENCES roles(key), level TEXT NOT NULL REFERENCES levels(key), detail TEXT NOT NULL, what TEXT NOT NULL, frames TEXT NOT NULL, PRIMARY KEY(key, role));
CREATE TABLE credit_prices(kind TEXT PRIMARY KEY, credits INTEGER NOT NULL, per TEXT NOT NULL, label TEXT NOT NULL);
CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL, note TEXT NOT NULL DEFAULT '');

-- People who sign in
CREATE TABLE spaces(id TEXT PRIMARY KEY, name TEXT NOT NULL, account_type TEXT NOT NULL CHECK(account_type IN ('individual','enterprise','archives')), sample INTEGER NOT NULL DEFAULT 0,
  brand TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'active', created TEXT NOT NULL);
CREATE TABLE custom_roles(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), name TEXT NOT NULL, base TEXT NOT NULL REFERENCES roles(key), cells TEXT NOT NULL, created_by TEXT NOT NULL, created TEXT NOT NULL, UNIQUE(space_id, name));
CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, space_id TEXT REFERENCES spaces(id), role TEXT NOT NULL,
  pass_hash TEXT NOT NULL, must_change INTEGER NOT NULL DEFAULT 1, temp_until INTEGER, status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','disabled','invited')),
  mfa_secret TEXT, mfa_enabled INTEGER NOT NULL DEFAULT 0, mfa_last_step INTEGER NOT NULL DEFAULT -1, mfa_required INTEGER NOT NULL DEFAULT 0, recovery TEXT NOT NULL DEFAULT '[]',
  reach TEXT NOT NULL DEFAULT '[]', ends_at INTEGER, last_seen INTEGER, created TEXT NOT NULL);
CREATE INDEX users_space ON users(space_id);
CREATE TABLE sessions(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, csrf TEXT NOT NULL, stage TEXT NOT NULL CHECK(stage IN ('mfa','full')),
  created INTEGER NOT NULL, expires INTEGER NOT NULL, seen INTEGER NOT NULL, device TEXT NOT NULL, ip TEXT NOT NULL);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE invites(token_hash TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), email TEXT NOT NULL, role TEXT NOT NULL, reach TEXT NOT NULL, mfa_required INTEGER NOT NULL,
  ends_at INTEGER, invited_by TEXT NOT NULL, expires INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open', created TEXT NOT NULL);
CREATE TABLE resets(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE outbox(id INTEGER PRIMARY KEY AUTOINCREMENT, recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE passes(id TEXT PRIMARY KEY, code_hash TEXT NOT NULL UNIQUE, space_id TEXT NOT NULL REFERENCES spaces(id), label TEXT NOT NULL, max_guests INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1);

-- Rules of a space
CREATE TABLE space_overrides(space_id TEXT NOT NULL REFERENCES spaces(id), role TEXT NOT NULL, class_key TEXT NOT NULL REFERENCES classes(key), level TEXT NOT NULL REFERENCES levels(key), by TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(space_id, role, class_key));
CREATE TABLE space_settings(space_id TEXT NOT NULL REFERENCES spaces(id), key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(space_id, key));
CREATE TABLE approval_rules(space_id TEXT NOT NULL REFERENCES spaces(id), class_key TEXT NOT NULL REFERENCES classes(key), action TEXT NOT NULL, approver TEXT NOT NULL, PRIMARY KEY(space_id, class_key, action));
CREATE TABLE requests(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), kind TEXT NOT NULL CHECK(kind IN ('action','access')), requester TEXT NOT NULL REFERENCES users(id), feature_no INTEGER NOT NULL,
  action TEXT NOT NULL, wants TEXT NOT NULL DEFAULT '', days INTEGER NOT NULL DEFAULT 0, reason TEXT NOT NULL DEFAULT '', status TEXT NOT NULL CHECK(status IN ('pending','approved','declined','cancelled','used','expired')),
  decided_by TEXT, decided_at TEXT, expires INTEGER, created TEXT NOT NULL);
CREATE INDEX requests_space ON requests(space_id, status);
CREATE TABLE grants(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, feature_no INTEGER NOT NULL, level TEXT NOT NULL REFERENCES levels(key), expires INTEGER NOT NULL, request_id TEXT);
CREATE TABLE support_grants(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), support_user TEXT NOT NULL REFERENCES users(id), granted_by TEXT NOT NULL, reason TEXT NOT NULL, expires INTEGER NOT NULL, ended INTEGER, created TEXT NOT NULL);
CREATE TABLE api_keys(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), name TEXT NOT NULL, prefix TEXT NOT NULL, key_hash TEXT NOT NULL UNIQUE, scopes TEXT NOT NULL, created_by TEXT NOT NULL, created TEXT NOT NULL, last_used TEXT, expires INTEGER, revoked INTEGER);
CREATE TABLE connections(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), kind TEXT NOT NULL, name TEXT NOT NULL, secret TEXT, state TEXT NOT NULL, created_by TEXT NOT NULL, created TEXT NOT NULL);

-- The audit log can only be added to. The two triggers make that true inside the database too.
CREATE TABLE audit(seq INTEGER PRIMARY KEY AUTOINCREMENT, space_id TEXT, actor TEXT, role TEXT, action TEXT NOT NULL, target TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '{}', request_id TEXT NOT NULL DEFAULT '', at TEXT NOT NULL, prev TEXT NOT NULL, hash TEXT NOT NULL);
CREATE INDEX audit_space ON audit(space_id, seq);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT, 'The audit log cannot be changed'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT, 'The audit log cannot be changed'); END;

-- Credits
CREATE TABLE accounts(space_id TEXT PRIMARY KEY REFERENCES spaces(id), balance INTEGER NOT NULL CHECK(balance>=0), reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved>=0), CHECK(reserved<=balance));
CREATE TABLE ledger(id INTEGER PRIMARY KEY AUTOINCREMENT, space_id TEXT NOT NULL, user_id TEXT, ref TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('grant','hold','settle','release')), credits INTEGER NOT NULL, at TEXT NOT NULL, UNIQUE(ref, kind));
CREATE TABLE credit_limits(space_id TEXT NOT NULL REFERENCES spaces(id), subject TEXT NOT NULL, monthly INTEGER NOT NULL CHECK(monthly>=0), PRIMARY KEY(space_id, subject));

-- Library
CREATE TABLE collections(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), name TEXT NOT NULL, created TEXT NOT NULL, UNIQUE(space_id, name));
CREATE TABLE collection_access(space_id TEXT NOT NULL, collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, level TEXT NOT NULL REFERENCES levels(key), PRIMARY KEY(collection_id, user_id));
CREATE TABLE files(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), collection_id TEXT REFERENCES collections(id), name TEXT NOT NULL, ext TEXT NOT NULL, mime TEXT NOT NULL, kind TEXT NOT NULL,
  size INTEGER NOT NULL, sha256 TEXT NOT NULL, uploaded_by TEXT NOT NULL, created TEXT NOT NULL, living TEXT NOT NULL DEFAULT 'unsure', scan TEXT NOT NULL, pages INTEGER NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '',
  sample INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active');
CREATE INDEX files_space ON files(space_id, created);
CREATE TABLE space_usage(space_id TEXT PRIMARY KEY REFERENCES spaces(id), used_bytes INTEGER NOT NULL DEFAULT 0, used_files INTEGER NOT NULL DEFAULT 0, reserved_bytes INTEGER NOT NULL DEFAULT 0, reserved_files INTEGER NOT NULL DEFAULT 0);
CREATE TABLE transcripts(file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE, page INTEGER NOT NULL, space_id TEXT NOT NULL, text TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'draft', by TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(file_id, page));
CREATE TABLE transcript_versions(id INTEGER PRIMARY KEY AUTOINCREMENT, file_id TEXT NOT NULL, page INTEGER NOT NULL, space_id TEXT NOT NULL, text TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE jobs(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), feature_no INTEGER NOT NULL REFERENCES features(no), file_ids TEXT NOT NULL, options TEXT NOT NULL, status TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '', credits INTEGER NOT NULL DEFAULT 0, created_by TEXT NOT NULL, created TEXT NOT NULL, finished TEXT);
CREATE INDEX jobs_space ON jobs(space_id, feature_no, created);
CREATE TABLE results(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), job_id TEXT, feature_no INTEGER NOT NULL REFERENCES features(no), file_id TEXT, page INTEGER NOT NULL DEFAULT 0,
  body TEXT NOT NULL, source TEXT NOT NULL CHECK(source IN ('engine','person')), state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','accepted','rejected')), created_by TEXT NOT NULL, decided_by TEXT, created TEXT NOT NULL);
CREATE INDEX results_space ON results(space_id, feature_no, state);

-- People and tree
CREATE TABLE people(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), name TEXT NOT NULL, born TEXT NOT NULL DEFAULT '', died TEXT NOT NULL DEFAULT '', deceased INTEGER NOT NULL DEFAULT 0,
  minor INTEGER NOT NULL DEFAULT 0, opened INTEGER NOT NULL DEFAULT 0, face_permission INTEGER NOT NULL DEFAULT 0, face_by TEXT, notes TEXT NOT NULL DEFAULT '', sample INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, merged_into TEXT);
CREATE INDEX people_space ON people(space_id);
CREATE TABLE links(id TEXT PRIMARY KEY, space_id TEXT NOT NULL, from_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE, to_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('parent','partner')),
  state TEXT NOT NULL DEFAULT 'confirmed' CHECK(state IN ('confirmed','suggested')), UNIQUE(from_id, to_id, kind));
CREATE TABLE events(id TEXT PRIMARY KEY, space_id TEXT NOT NULL, person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE, year INTEGER NOT NULL, title TEXT NOT NULL, place TEXT NOT NULL DEFAULT '', file_id TEXT REFERENCES files(id) ON DELETE SET NULL);
CREATE TABLE spellings(person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE, space_id TEXT NOT NULL, variant TEXT NOT NULL, PRIMARY KEY(person_id, variant));

-- Sharing and small collections
CREATE TABLE shares(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), kind TEXT NOT NULL CHECK(kind IN ('family_link','public_page')), target_type TEXT NOT NULL, target_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL, created TEXT NOT NULL, expires INTEGER NOT NULL, revoked INTEGER, views INTEGER NOT NULL DEFAULT 0);
CREATE TABLE items(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), feature_no INTEGER NOT NULL REFERENCES features(no), title TEXT NOT NULL, body TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'open', owner TEXT NOT NULL, created TEXT NOT NULL);
CREATE INDEX items_space ON items(space_id, feature_no);
`,
  // The bell: short notices for one person, made by the server when something they care about happens.
  `
CREATE TABLE notices(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', to_path TEXT NOT NULL DEFAULT '', action TEXT NOT NULL DEFAULT '', created TEXT NOT NULL, read_at TEXT);
CREATE INDEX notices_user ON notices(user_id, created);
ALTER TABLE events ADD COLUMN approx INTEGER NOT NULL DEFAULT 0;
`,
  // The canvas boards as sample data (a gzipped tree per board). Only a sample database has any.
  `
CREATE TABLE board_previews(id TEXT PRIMARY KEY, body BLOB NOT NULL);
`,
  // Social sign-in: which outside logins belong to whom, the half-finished trips out and back, and the people waiting at "One more step".
  `
CREATE TABLE identities(provider TEXT NOT NULL, subject TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, email TEXT NOT NULL, created TEXT NOT NULL, last_used TEXT, PRIMARY KEY(provider, subject));
CREATE INDEX identities_user ON identities(user_id);
CREATE TABLE social_flows(state_hash TEXT PRIMARY KEY, provider TEXT NOT NULL, verifier TEXT NOT NULL, nonce TEXT NOT NULL, bind_hash TEXT NOT NULL, link_user TEXT, created INTEGER NOT NULL);
CREATE TABLE social_pending(bind_hash TEXT PRIMARY KEY, provider TEXT NOT NULL, subject TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('new','link')), user_id TEXT, created INTEGER NOT NULL);
ALTER TABLE users ADD COLUMN origin TEXT NOT NULL DEFAULT 'password';
ALTER TABLE users ADD COLUMN password_usable INTEGER NOT NULL DEFAULT 1;
`,
  // Sample add-ons: what a sample space turned on in the Features page. Display only (nothing is charged and no role rule reads it).
  `
CREATE TABLE sample_addons(space_id TEXT NOT NULL REFERENCES spaces(id), feature_no INTEGER NOT NULL REFERENCES features(no), by TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(space_id, feature_no));
`,
  // Research: facts with the sources that give them, merges that can be undone, proof reports, and research projects with their notes and tasks.
  `
CREATE TABLE evidence(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE, field TEXT NOT NULL, value TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('original','derived','caption','told')), file_id TEXT REFERENCES files(id) ON DELETE SET NULL, cite TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created TEXT NOT NULL);
CREATE INDEX evidence_person ON evidence(person_id, field);
CREATE TABLE evidence_choice(person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE, field TEXT NOT NULL, space_id TEXT NOT NULL, evidence_id TEXT REFERENCES evidence(id) ON DELETE CASCADE, by TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(person_id, field));
CREATE TABLE merges(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), keep_id TEXT NOT NULL, gone_id TEXT NOT NULL, snapshot TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL, undone_at TEXT, undone_by TEXT);
CREATE INDEX merges_space ON merges(space_id, at);
CREATE TABLE not_same(space_id TEXT NOT NULL REFERENCES spaces(id), a_id TEXT NOT NULL, b_id TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(a_id, b_id));
CREATE TABLE proof_reports(person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE, field TEXT NOT NULL, space_id TEXT NOT NULL, question TEXT, analysis TEXT, conclusion TEXT, edited_by TEXT, edited_at TEXT, checked_by TEXT, checked_at TEXT, PRIMARY KEY(person_id, field));
CREATE TABLE research_projects(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), name TEXT NOT NULL, question TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created TEXT NOT NULL, UNIQUE(space_id, name));
CREATE TABLE research_people(project_id TEXT NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE, person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE, PRIMARY KEY(project_id, person_id));
CREATE TABLE research_notes(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE, space_id TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('note','task')), body TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0, person_id TEXT REFERENCES people(id) ON DELETE SET NULL, by TEXT NOT NULL, at TEXT NOT NULL, done_by TEXT, done_at TEXT);
CREATE INDEX research_notes_project ON research_notes(project_id, at);
CREATE TABLE research_places(project_id TEXT NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE, old_name TEXT NOT NULL, current_name TEXT NOT NULL, PRIMARY KEY(project_id, old_name));
`,
  // Studio, second pass: who a review item was given to, saved workflows, and who made each guest pass.
  `
CREATE TABLE review_assignments(space_id TEXT NOT NULL REFERENCES spaces(id), kind TEXT NOT NULL CHECK(kind IN ('result','page')), item_id TEXT NOT NULL, assignee TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, assigned_by TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(space_id, kind, item_id));
CREATE INDEX review_assignments_user ON review_assignments(assignee);
CREATE TABLE workflows(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), name TEXT NOT NULL, steps TEXT NOT NULL, created_by TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL, UNIQUE(space_id, name));
ALTER TABLE passes ADD COLUMN created_by TEXT;
ALTER TABLE passes ADD COLUMN created TEXT;
`,
  // Faces named by hand: a box on a photo (shares of the picture, 0 to 1) and the person it is. No face is ever found by a machine here.
  `
CREATE TABLE face_tags(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE, person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  x REAL NOT NULL, y REAL NOT NULL, w REAL NOT NULL, h REAL NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL,
  CHECK(x>=0 AND y>=0 AND w>=0.02 AND h>=0.02 AND x+w<=1.000001 AND y+h<=1.000001));
CREATE INDEX face_tags_file ON face_tags(file_id);
CREATE INDEX face_tags_person ON face_tags(person_id);
`,
  // Connect your systems (157): outgoing addresses per space, their signing secret (sealed with the data key) and every attempt to send.
  `
CREATE TABLE webhooks(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), url TEXT NOT NULL, events TEXT NOT NULL, secret TEXT NOT NULL, created_by TEXT NOT NULL, created TEXT NOT NULL);
CREATE INDEX webhooks_space ON webhooks(space_id);
CREATE TABLE webhook_attempts(id INTEGER PRIMARY KEY AUTOINCREMENT, webhook_id TEXT NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE, space_id TEXT NOT NULL, event TEXT NOT NULL, sent INTEGER NOT NULL, reason TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL);
CREATE INDEX webhook_attempts_space ON webhook_attempts(space_id, id);
`,
  // Module 1 per-project settings: numbered versions (never changed, only added), tag values on a page with the box they came from,
  // and runs a project starts by itself when a file arrives. Each value and run keeps the settings version it was made under.
  `
CREATE TABLE project_settings(collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE, version INTEGER NOT NULL, space_id TEXT NOT NULL REFERENCES spaces(id),
  body TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(collection_id, version));
CREATE TABLE tag_values(file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE, page INTEGER NOT NULL, tag TEXT NOT NULL COLLATE NOCASE, space_id TEXT NOT NULL REFERENCES spaces(id),
  collection_id TEXT NOT NULL, value TEXT NOT NULL, x REAL, y REAL, w REAL, h REAL, settings_version INTEGER NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL,
  PRIMARY KEY(file_id, page, tag), CHECK((x IS NULL AND y IS NULL AND w IS NULL AND h IS NULL) OR (x>=0 AND y>=0 AND w>0 AND h>0 AND x+w<=1.000001 AND y+h<=1.000001)));
CREATE INDEX tag_values_project ON tag_values(collection_id);
CREATE TABLE runs(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE, workflow_id TEXT, workflow_name TEXT NOT NULL,
  settings_version INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('queued','not_connected','done','failed')), trigger TEXT NOT NULL CHECK(trigger IN ('auto','manual')),
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL, steps TEXT NOT NULL, created_by TEXT NOT NULL, created TEXT NOT NULL);
CREATE INDEX runs_project ON runs(collection_id, created);
`,
  // Page runs (Module 1 Documents): one row per page of a file in one run, moved step by step by the server's worker. A lease marks the
  // row a worker holds; an expired lease can be taken over. Repeats of the same request with one Idempotency-Key give back the first answer.
  `
CREATE TABLE doc_pages(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE, page INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('uploaded','checking','splitting','evaluating','restoring','reading','extracting','validating','needs_review','ready','approved','exported','failed','rejected','cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0, run_after INTEGER NOT NULL DEFAULT 0, lease_until INTEGER, lease_owner TEXT, reason TEXT NOT NULL DEFAULT '',
  failed_step TEXT, not_cleaned INTEGER NOT NULL DEFAULT 0, measured TEXT, source TEXT CHECK(source IN ('person','file_text')), blank INTEGER NOT NULL DEFAULT 0,
  rule_failures TEXT NOT NULL DEFAULT '[]', settings_version TEXT NOT NULL DEFAULT 'none', created_by TEXT NOT NULL, updated INTEGER NOT NULL, UNIQUE(job_id, file_id, page));
CREATE INDEX doc_pages_due ON doc_pages(state, run_after);
CREATE INDEX doc_pages_file ON doc_pages(file_id, page);
CREATE TABLE idempotency(space_id TEXT NOT NULL REFERENCES spaces(id), user_id TEXT NOT NULL, scope TEXT NOT NULL, key TEXT NOT NULL, fingerprint TEXT NOT NULL, ref TEXT NOT NULL, at TEXT NOT NULL,
  PRIMARY KEY(space_id, user_id, scope, key));
`,
  // Family tree intake (Module 2): suggestions from a reading result, typing or spoken words, kept until a person accepts them; and the record
  // or recording behind each link that was saved from one.
  `
CREATE TABLE family_jobs(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), kind TEXT NOT NULL CHECK(kind IN ('record','typed','speech')),
  status TEXT NOT NULL CHECK(status IN ('received','transcribing','understanding','awaiting_confirm','applying','done','failed','cancelled')),
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL, request TEXT NOT NULL, output TEXT NOT NULL DEFAULT '{}', added TEXT, created_by TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL);
CREATE INDEX family_jobs_space ON family_jobs(space_id, created);
CREATE TABLE link_sources(link_id TEXT PRIMARY KEY REFERENCES links(id) ON DELETE CASCADE, space_id TEXT NOT NULL, job_id TEXT, file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  page INTEGER, box TEXT, from_ms INTEGER, to_ms INTEGER, quote TEXT NOT NULL DEFAULT '');
`,
  // Accounts to an industry standard: the local mailbox (local and test runs only), confirmed e-mail addresses, one-use e-mail links (sign-up
  // confirmation, new address), what a person agreed to at sign-up, passkeys and their one-use challenges, deletion after a grace period,
  // and single sign-on per organisation (the client secret sealed with the data key) with its half-finished trips.
  `
CREATE TABLE mail_outbox(id INTEGER PRIMARY KEY AUTOINCREMENT, recipient TEXT NOT NULL, subject TEXT NOT NULL, text TEXT NOT NULL, html TEXT NOT NULL, at TEXT NOT NULL);
ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN terms_version TEXT;
ALTER TABLE users ADD COLUMN terms_at TEXT;
ALTER TABLE users ADD COLUMN news_opt_in INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN delete_after INTEGER;
CREATE TABLE email_tokens(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('verify','change')),
  email TEXT NOT NULL, payload TEXT NOT NULL DEFAULT '{}', expires INTEGER NOT NULL, created INTEGER NOT NULL);
CREATE INDEX email_tokens_user ON email_tokens(user_id, kind);
CREATE TABLE passkeys(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, public_key TEXT NOT NULL, alg INTEGER NOT NULL,
  sign_count INTEGER NOT NULL DEFAULT 0, name TEXT NOT NULL, created TEXT NOT NULL, last_used TEXT);
CREATE INDEX passkeys_user ON passkeys(user_id);
CREATE TABLE passkey_challenges(challenge_hash TEXT PRIMARY KEY, user_id TEXT, kind TEXT NOT NULL CHECK(kind IN ('register','login')), expires INTEGER NOT NULL);
CREATE TABLE sso_configs(space_id TEXT PRIMARY KEY REFERENCES spaces(id), issuer TEXT NOT NULL, client_id TEXT NOT NULL, client_secret TEXT NOT NULL,
  domain TEXT NOT NULL UNIQUE COLLATE NOCASE, updated_by TEXT NOT NULL, updated TEXT NOT NULL);
CREATE TABLE sso_identities(space_id TEXT NOT NULL REFERENCES spaces(id), subject TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created TEXT NOT NULL,
  PRIMARY KEY(space_id, subject));
CREATE TABLE sso_flows(state_hash TEXT PRIMARY KEY, space_id TEXT NOT NULL, verifier TEXT NOT NULL, nonce TEXT NOT NULL, bind_hash TEXT NOT NULL, created INTEGER NOT NULL);
`, // Module 5 photos: photos cut by hand from an album page (the page is never changed), tags a person types on a photo, and the face box a
  // person chose as someone's picture (feature 120; deleted with the box).
  `
CREATE TABLE album_photos(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), album_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  photo_id TEXT NOT NULL UNIQUE REFERENCES files(id) ON DELETE CASCADE, x REAL NOT NULL, y REAL NOT NULL, w REAL NOT NULL, h REAL NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL);
CREATE INDEX album_photos_album ON album_photos(album_id);
CREATE TABLE photo_tags(file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE, space_id TEXT NOT NULL, tag TEXT NOT NULL COLLATE NOCASE, by TEXT NOT NULL, at TEXT NOT NULL,
  PRIMARY KEY(file_id, tag));
ALTER TABLE people ADD COLUMN picture_tag TEXT REFERENCES face_tags(id) ON DELETE SET NULL;
`,
  // Module 4 Audio: one job per recording, moved step by step by the server's worker (leases, retries, pieces that resume), the stretches of
  // speech with their times and every change to them, chapters, and people, places and dates marked on a stretch of time.
  `
CREATE TABLE audio_jobs(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE, batch_id TEXT,
  status TEXT NOT NULL CHECK(status IN ('queued','preparing','improving','transcribing','speakers','joining','needs_review','done','failed','cancelled')),
  settings TEXT NOT NULL, catalogue TEXT, duration_ms INTEGER, given_ms INTEGER, measures TEXT, measured_by TEXT CHECK(measured_by IN ('server','browser')), filters TEXT NOT NULL DEFAULT '[]',
  improve_note TEXT NOT NULL DEFAULT '', film INTEGER NOT NULL DEFAULT 0, speakers TEXT NOT NULL DEFAULT '{}', chapters TEXT NOT NULL DEFAULT '[]',
  attempts INTEGER NOT NULL DEFAULT 0, run_after INTEGER NOT NULL DEFAULT 0, lease_until INTEGER, lease_owner TEXT, reason TEXT NOT NULL DEFAULT '', failed_step TEXT,
  approved_by TEXT, approved_at TEXT, created_by TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL);
CREATE INDEX audio_jobs_due ON audio_jobs(status, run_after);
CREATE INDEX audio_jobs_file ON audio_jobs(space_id, file_id);
CREATE TABLE audio_pieces(job_id TEXT NOT NULL REFERENCES audio_jobs(id) ON DELETE CASCADE, space_id TEXT NOT NULL, piece INTEGER NOT NULL, from_ms INTEGER NOT NULL, to_ms INTEGER,
  status TEXT NOT NULL CHECK(status IN ('queued','done','not_connected','failed')), attempts INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(job_id, piece));
CREATE TABLE audio_segments(id INTEGER PRIMARY KEY AUTOINCREMENT, space_id TEXT NOT NULL, job_id TEXT NOT NULL REFERENCES audio_jobs(id) ON DELETE CASCADE, piece INTEGER,
  from_ms INTEGER NOT NULL, to_ms INTEGER NOT NULL, speaker TEXT, text TEXT NOT NULL, confidence REAL, source TEXT NOT NULL CHECK(source IN ('person','engine')),
  version INTEGER NOT NULL DEFAULT 1, by TEXT NOT NULL, at TEXT NOT NULL, CHECK(from_ms>=0 AND to_ms>from_ms));
CREATE INDEX audio_segments_job ON audio_segments(job_id, from_ms);
CREATE TABLE audio_edits(id INTEGER PRIMARY KEY AUTOINCREMENT, space_id TEXT NOT NULL, segment_id INTEGER NOT NULL REFERENCES audio_segments(id) ON DELETE CASCADE,
  old TEXT NOT NULL, new TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE audio_marks(id INTEGER PRIMARY KEY AUTOINCREMENT, space_id TEXT NOT NULL, job_id TEXT NOT NULL REFERENCES audio_jobs(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('person','place','date')), value TEXT NOT NULL, from_ms INTEGER NOT NULL, to_ms INTEGER NOT NULL, quote TEXT NOT NULL DEFAULT '',
  by TEXT NOT NULL, at TEXT NOT NULL, CHECK(from_ms>=0 AND to_ms>from_ms));
`,
  // Module 3 restoration results: what was measured and done to a page or photo, and the cleaned copy kept beside the original (never over
  // it). One row per try; Studio accepts or rejects a row, a re-run adds a new one, so the history stays.
  `
CREATE TABLE restorations(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  page INTEGER NOT NULL, job_id TEXT, profile TEXT NOT NULL CHECK(profile IN ('document','certificate','photo','film_frame')),
  source TEXT NOT NULL CHECK(source IN ('pipeline','browser','engine')), decision TEXT NOT NULL CHECK(decision IN ('enhanced','skipped','kept_original')),
  label TEXT NOT NULL CHECK(label IN ('Cleaned','Restored with AI','Original')), report TEXT NOT NULL, options TEXT NOT NULL DEFAULT '{}', image TEXT,
  review TEXT CHECK(review IN ('pending','accepted','rejected')), review_note TEXT NOT NULL DEFAULT '', reviewed_by TEXT, created_by TEXT NOT NULL, created TEXT NOT NULL);
CREATE INDEX restorations_file ON restorations(space_id, file_id, page);
`,
  // Ask about your family as a chat: each person's own conversations in a space. Messages form a tree (parent_id), so an edited question or an
  // answer asked again is a branch beside the first, not a replacement. sources holds what each answer cites; nothing in it is made up.
  `
CREATE TABLE chats(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, updated TEXT NOT NULL);
CREATE INDEX chats_owner ON chats(space_id, user_id, updated);
CREATE TABLE chat_messages(id TEXT PRIMARY KEY, chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE, space_id TEXT NOT NULL, parent_id TEXT REFERENCES chat_messages(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('user','assistant')), text TEXT NOT NULL, sources TEXT NOT NULL DEFAULT '[]', files TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'done' CHECK(status IN ('done','stopped','failed')), engine TEXT NOT NULL DEFAULT 'none',
  rating INTEGER NOT NULL DEFAULT 0 CHECK(rating BETWEEN -1 AND 1), rating_note TEXT NOT NULL DEFAULT '', created TEXT NOT NULL);
CREATE INDEX chat_messages_chat ON chat_messages(chat_id, created);
`,
  // The family tree viewer: the sex a person was recorded with (drawn as a shape on their card; 'unknown' until someone records it), and the person
  // each member starts the tree with on their own screen.
  `
ALTER TABLE people ADD COLUMN sex TEXT NOT NULL DEFAULT 'unknown' CHECK(sex IN ('female','male','unknown'));
CREATE TABLE tree_home(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, space_id TEXT NOT NULL REFERENCES spaces(id),
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE, PRIMARY KEY(user_id, space_id));
`,
  // Workflow runs that really move: the step a run is at, how many steps it has taken (a condition that loops back is stopped), the plain
  // reason for its status, and a lease the run worker holds while it moves the run. The status list grows, so the table is made again.
  `
CREATE TABLE runs_new(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id), collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE, workflow_id TEXT, workflow_name TEXT NOT NULL,
  settings_version INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('queued','running','waiting','done','sent_back','stopped','failed','not_connected')), trigger TEXT NOT NULL CHECK(trigger IN ('auto','manual')),
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL, steps TEXT NOT NULL, created_by TEXT NOT NULL, created TEXT NOT NULL,
  cursor INTEGER NOT NULL DEFAULT 0, hops INTEGER NOT NULL DEFAULT 0, reason TEXT NOT NULL DEFAULT '', lease_until INTEGER, lease_owner TEXT, updated TEXT);
INSERT INTO runs_new(id,space_id,collection_id,workflow_id,workflow_name,settings_version,status,trigger,file_id,steps,created_by,created)
  SELECT id,space_id,collection_id,workflow_id,workflow_name,settings_version,status,trigger,file_id,steps,created_by,created FROM runs;
DROP TABLE runs;
ALTER TABLE runs_new RENAME TO runs;
CREATE INDEX runs_project ON runs(collection_id, created);
CREATE INDEX runs_active ON runs(status);
`,
];
