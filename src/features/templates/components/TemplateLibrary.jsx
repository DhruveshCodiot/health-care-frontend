import { useMemo } from 'react';
import clsx from 'clsx';
import { Archive, ArchiveRestore, Copy, Pencil, Trash2, UsersRound } from 'lucide-react';
import { AnatomyFigure } from '@/components/appointment/AnatomyPainMap';
import {
  BODY_GENDERS,
  BODY_PARTS,
  BODY_VIEWS,
} from '@/components/appointment/BodyPainSelector/bodyParts.config';
import { Badge, Button, Drawer } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatDate } from '@/utils/formatDate';
import { TEMPLATE_STATUS, TEMPLATE_STATUS_META, cptName } from '../templateConstants';
import {
  describeRegions,
  formatDxFamilies,
  matcherText,
  regionCodes,
  specificityLabel,
  toMappingRows,
  toRoman,
} from '../templateHelpers';
import styles from './Templates.module.css';

const { DRAFT, ARCHIVED } = TEMPLATE_STATUS;

const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;
const editPath = (template) => buildPath(ROUTES.ORG_TEMPLATE_EDIT, { id: template.id });
const copyPath = (template) => `${ROUTES.ORG_TEMPLATE_NEW}?copy=${template.id}`;

export const TemplateStatus = ({ template }) => {
  const meta = TEMPLATE_STATUS_META[template.status] ?? TEMPLATE_STATUS_META.draft;
  return (
    <Badge variant={meta.variant} dot size="sm">
      {meta.label}
    </Badge>
  );
};

const VersionTag = ({ template }) => (
  <span className={styles.version}>
    {template.version ? `v${template.version}` : 'unpublished'}
  </span>
);

/**
 * The covered regions drawn on a small figure: the back when every region is back-only
 * (low back, mid back), otherwise the front.
 */
export const RegionThumb = ({ regions, both = false }) => {
  const codes = useMemo(() => regionCodes(regions), [regions]);
  const backOnly =
    regions.length > 0 &&
    regions.every((region) => !BODY_PARTS[region.code]?.views.includes(BODY_VIEWS.FRONT));
  const views = both
    ? [BODY_VIEWS.FRONT, BODY_VIEWS.BACK]
    : [backOnly ? BODY_VIEWS.BACK : BODY_VIEWS.FRONT];
  return (
    <div className={clsx(styles.thumb, both && styles.thumbBoth)} aria-hidden="true">
      {views.map((view) => (
        <AnatomyFigure
          key={view}
          gender={BODY_GENDERS.MALE}
          view={view}
          selectedCodes={codes}
          readOnly
          compact
        />
      ))}
    </div>
  );
};

/** One template in the library grid. The card opens the details panel. */
export const TemplateCard = ({ template, onOpen }) => {
  const { matcher, patients = [] } = template;
  const regions = describeRegions(matcher.regions);
  return (
    <article className={clsx(styles.card, template.status === ARCHIVED && styles.cardMuted)}>
      <RegionThumb regions={matcher.regions} />
      <div className={styles.cardBody}>
        <div className={styles.cardHead}>
          <TemplateStatus template={template} />
          <VersionTag template={template} />
        </div>
        <h3 className={styles.cardTitle}>
          <button type="button" onClick={() => onOpen(template)}>
            {template.name}
          </button>
        </h3>
        <span className={clsx(styles.cardCode, 'mono')}>{template.code}</span>

        <ul className={styles.tags} aria-label="Fires when">
          {regions.map((region) => (
            <li key={region} className={styles.tagRegion}>
              {region}
            </li>
          ))}
          {matcher.dxFamilies.map((family) => (
            <li key={family} className="mono">
              {family}–
            </li>
          ))}
          {matcher.surgical !== 'any' && (
            <li>{matcher.surgical === 'yes' ? 'surgical' : 'non-surgical'}</li>
          )}
        </ul>

        <div className={styles.cardFoot}>
          <span>
            {count(template.measures.length, 'measure')} · {count(template.phases.length, 'phase')}{' '}
            · {count(template.codes.length, 'code')}
          </span>
          <span className={styles.onIt}>
            <UsersRound size={13} aria-hidden="true" />
            {patients.length ? `${patients.length} on it now` : '0 now'}
          </span>
        </div>
      </div>
    </article>
  );
};

/** "The mapping": which condition resolves to which template, most specific first. */
export const MappingTable = ({ templates, onOpen }) => {
  const rows = useMemo(() => toMappingRows(templates), [templates]);
  return (
    <div className={styles.mapping}>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <caption className="sr-only">Condition to template mapping</caption>
          <thead>
            <tr>
              <th scope="col">Condition</th>
              <th scope="col">Matches when</th>
              <th scope="col">Template</th>
              <th scope="col">On it now</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((template) => (
              <tr key={template.id}>
                <th scope="row">
                  <button type="button" onClick={() => onOpen(template)}>
                    {template.name}
                  </button>
                  {template.description && <span>{template.description}</span>}
                </th>
                <td>
                  {matcherText(template.matcher)}
                  <span>{specificityLabel(template.matcher)}</span>
                </td>
                <td>
                  <span className="mono">{template.code}</span>
                  <VersionTag template={template} />
                </td>
                <td>
                  {template.patients?.length ? (
                    <Badge variant="primary" size="sm">
                      {count(template.patients.length, 'patient')}
                    </Badge>
                  ) : (
                    <span className={styles.none}>0 now</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>
        Most specific match wins: a surgical flag beats a region generic, a dx family beats a
        region. Running episodes pin the version they started on.
      </p>
    </div>
  );
};

const Section = ({ title, children }) => (
  <section className={styles.section}>
    <h3>{title}</h3>
    {children}
  </section>
);

/** Everything about one template, in a side panel, with its actions. */
export const TemplateDetails = ({ template, canManage, onClose, onStatus, onDelete }) => {
  if (!template) return null;
  const { matcher, documentation, outcome, patients = [], versions = [] } = template;
  const isDraft = template.status === DRAFT;
  const archived = template.status === ARCHIVED;

  return (
    <Drawer
      open
      onClose={onClose}
      size="lg"
      title={template.name}
      subtitle={`${template.code} · ${template.version ? `v${template.version}` : 'unpublished draft'}`}
      footer={
        canManage && (
          <div className={styles.drawerActions}>
            <Button icon={Pencil} to={editPath(template)}>
              {isDraft ? 'Continue editing' : 'Edit'}
            </Button>
            <Button variant="outline" icon={Copy} to={copyPath(template)}>
              Duplicate
            </Button>
            {isDraft ? (
              <Button variant="ghost" icon={Trash2} onClick={() => onDelete(template)}>
                Delete draft
              </Button>
            ) : (
              <Button
                variant="ghost"
                icon={archived ? ArchiveRestore : Archive}
                onClick={() => onStatus(template)}
              >
                {archived ? 'Restore' : 'Archive'}
              </Button>
            )}
          </div>
        )
      }
    >
      <div className={styles.details}>
        <div className={styles.detailsTop}>
          <RegionThumb regions={matcher.regions} both />
          <dl className={styles.facts}>
            <div>
              <dt>Status</dt>
              <dd>
                <TemplateStatus template={template} />
              </dd>
            </div>
            <div>
              <dt>Fires when</dt>
              <dd>{matcherText(matcher) || '—'}</dd>
            </div>
            <div>
              <dt>Regions</dt>
              <dd>{describeRegions(matcher.regions).join(', ') || '—'}</dd>
            </div>
            <div>
              <dt>Dx family</dt>
              <dd className="mono">{formatDxFamilies(matcher.dxFamilies) || 'any'}</dd>
            </div>
            <div>
              <dt>Specificity</dt>
              <dd>{specificityLabel(matcher)}</dd>
            </div>
            <div>
              <dt>Owner</dt>
              <dd>
                {template.owner} · last edited {formatDate(template.updatedAt)}
              </dd>
            </div>
          </dl>
        </div>

        <Section title="Objective set — measured every visit">
          {template.measures.length ? (
            <ul className={styles.plainList}>
              {template.measures.map((measure) => (
                <li key={measure.name}>
                  <span>{measure.name}</span>
                  {measure.unit && <em>{measure.unit}</em>}
                </li>
              ))}
              {outcome && (
                <li className={styles.plainOutcome}>
                  <span>
                    {outcome.name} · every {outcome.cadenceDays} days
                  </span>
                  {outcome.maxScore != null && <em>/{outcome.maxScore}</em>}
                </li>
              )}
            </ul>
          ) : (
            <p className={styles.none}>No measures yet.</p>
          )}
        </Section>

        <Section title="Phases and gates">
          {template.phases.length ? (
            <ol className={styles.phaseList}>
              {template.phases.map((phase, index) => (
                <li key={phase.name}>
                  <span className={styles.phaseBadge}>{toRoman(index)}</span>
                  <div>
                    <strong>{phase.name}</strong>
                    {phase.timeframe && <span>{phase.timeframe}</span>}
                    <p>{phase.gate}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.none}>No phases yet.</p>
          )}
        </Section>

        <Section title="Codes it starts from">
          {template.codes.length ? (
            <ul className={styles.plainList}>
              {template.codes.map((item) => (
                <li key={item.code}>
                  <span>
                    <span className="mono">{item.code}</span> {cptName(item.code)}
                  </span>
                  {item.usage && <em>{item.usage}</em>}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.none}>No codes yet.</p>
          )}
        </Section>

        <Section title="Documentation & cadence">
          <dl className={styles.facts}>
            <div>
              <dt>Subjective prompts</dt>
              <dd>{documentation.subjectivePrompts || '—'}</dd>
            </div>
            <div>
              <dt>HEP starting set</dt>
              <dd>{documentation.hepStartingSet || '—'}</dd>
            </div>
            <div>
              <dt>Progress note</dt>
              <dd>
                {documentation.progressNoteEvery
                  ? `every ${documentation.progressNoteEvery} visits`
                  : '—'}
              </dd>
            </div>
          </dl>
        </Section>

        <Section title="On it now">
          {patients.length ? (
            <ul className={styles.tags}>
              {patients.map((patient) => (
                <li key={patient}>{patient}</li>
              ))}
            </ul>
          ) : (
            <p className={styles.none}>No running episodes use this template.</p>
          )}
        </Section>

        {versions.length > 0 && (
          <Section title="Version history">
            <ul className={styles.history}>
              {versions.map((entry) => (
                <li key={entry.version}>
                  <span className={styles.version}>v{entry.version}</span>
                  <span>{formatDate(entry.publishedAt)}</span>
                  <span>{entry.note || '—'}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </Drawer>
  );
};
