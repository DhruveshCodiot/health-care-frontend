import { useMemo } from 'react';
import { analyseMatcher, describeRegions, specificityLabel } from './templateHelpers';

const names = (templates) => templates.map((item) => item.code).join(', ');

/** What the matcher means against the active library: collisions, who wins, who is affected. */
export const useEngineChecks = (matcher, templates, selfId) =>
  useMemo(() => {
    const regions = describeRegions(matcher.regions);
    if (regions.length === 0) {
      return {
        blocked: false,
        lines: [
          {
            tone: 'wait',
            title: 'Waiting for a region',
            text: 'Pick where the template applies and the checks run against every active template.',
          },
        ],
      };
    }
    const { collisions, winsOver, losesTo } = analyseMatcher(matcher, templates, selfId);
    const where = regions.join(' and ');
    const lines = [
      collisions.length
        ? {
            tone: 'warn',
            title: collisions.length === 1 ? '1 collision' : `${collisions.length} collisions`,
            text: `Fits the same patients as ${names(collisions)} with the same specificity. Add a diagnosis family, the surgical flag or chronicity so one of them wins.`,
          }
        : {
            tone: 'ok',
            title: 'No collisions',
            text: `${where[0].toUpperCase()}${where.slice(1)} selected — no tie with an active template.`,
          },
      {
        tone: 'ok',
        title: `Specificity computed · ${specificityLabel(matcher).toLowerCase()}`,
        text:
          [
            winsOver.length ? `Wins over ${names(winsOver)}` : '',
            losesTo.length ? `still loses to ${names(losesTo)}` : '',
          ]
            .filter(Boolean)
            .join('; ') || 'No other active template overlaps this matcher.',
      },
      {
        tone: 'ok',
        title: 'Nobody re-maps',
        text: 'Running episodes keep their template — this fires on the next matching evaluation.',
      },
    ];
    return { blocked: collisions.length > 0, lines };
  }, [matcher, templates, selfId]);
