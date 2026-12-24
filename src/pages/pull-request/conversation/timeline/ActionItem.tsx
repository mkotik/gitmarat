import {
  CrossReferenceIcon,
  EyeIcon,
  GitBranchIcon,
  GitMergeIcon,
  GitPullRequestClosedIcon,
  GitPullRequestDraftIcon,
  GitPullRequestIcon,
  PencilIcon,
  PersonIcon,
  RepoPushIcon,
  TagIcon,
  type Icon,
} from '@primer/octicons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { pullRequestPathFrom } from '@/github/pullRequestLink';
import type { PullRequest, TimelineAction } from '@/github/types';
import { Avatar } from '../../components/Avatar';
import { RelativeTime } from '../../components/RelativeTime';
import { UserName } from '../../components/UserName';
import { TimelineRow, type TimelineTone } from './TimelineRow';

interface Description {
  icon: Icon;
  tone?: TimelineTone;
  /** What follows the person's name: "closed this". */
  did: ReactNode;
}

/** How an action reads in the timeline. Null for the kinds this app does not show yet. */
function describe(action: TimelineAction, pullRequest: PullRequest): Description | null {
  const headBranch = <span className="branch-name">{pullRequest.head.ref}</span>;
  switch (action.event) {
    case 'merged':
      return {
        icon: GitMergeIcon,
        tone: 'done',
        did: (
          <>
            merged commit <code>{action.commit_id?.slice(0, 7)}</code> into{' '}
            <span className="branch-name">{pullRequest.base.ref}</span>
          </>
        ),
      };
    case 'closed':
      return { icon: GitPullRequestClosedIcon, tone: 'danger', did: 'closed this' };
    case 'reopened':
      return { icon: GitPullRequestIcon, tone: 'success', did: 'reopened this' };
    case 'ready_for_review':
      return { icon: EyeIcon, did: 'marked this pull request as ready for review' };
    case 'convert_to_draft':
      return { icon: GitPullRequestDraftIcon, did: 'marked this pull request as draft' };
    case 'review_requested': {
      const reviewer = action.requested_reviewer?.login ?? action.requested_team?.name;
      return {
        icon: EyeIcon,
        did:
          reviewer === action.actor?.login ? (
            'self-requested a review'
          ) : (
            <>
              requested a review from <strong>{reviewer}</strong>
            </>
          ),
      };
    }
    case 'head_ref_deleted':
      return { icon: GitBranchIcon, did: <>deleted the {headBranch} branch</> };
    case 'head_ref_restored':
      return { icon: GitBranchIcon, did: <>restored the {headBranch} branch</> };
    case 'head_ref_force_pushed':
      return { icon: RepoPushIcon, did: <>force-pushed the {headBranch} branch</> };
    case 'renamed':
      return {
        icon: PencilIcon,
        did: (
          <>
            changed the title <del>{action.rename?.from}</del> <ins>{action.rename?.to}</ins>
          </>
        ),
      };
    case 'labeled':
    case 'unlabeled':
      return {
        icon: TagIcon,
        did: (
          <>
            {action.event === 'labeled' ? 'added' : 'removed'} the <strong>{action.label?.name}</strong> label
          </>
        ),
      };
    case 'assigned':
    case 'unassigned': {
      const verb = action.event === 'assigned' ? 'assigned' : 'unassigned';
      return {
        icon: PersonIcon,
        did:
          action.assignee?.login === action.actor?.login ? (
            `self-${verb} this`
          ) : (
            <>
              {verb} <strong>{action.assignee?.login}</strong>
            </>
          ),
      };
    }
    case 'cross-referenced': {
      const issue = action.source?.issue;
      if (!issue) return null;
      const title = `${issue.title} #${issue.number}`;
      // Another pull request opens here. An issue opens on GitHub.
      const here = pullRequestPathFrom(issue.html_url);
      return {
        icon: CrossReferenceIcon,
        did: <>mentioned this in {here ? <Link to={here}>{title}</Link> : <a href={issue.html_url}>{title}</a>}</>,
      };
    }
    default:
      return null;
  }
}

interface ActionItemProps {
  action: TimelineAction;
  pullRequest: PullRequest;
}

/** A line of the timeline saying who did what: merged, closed, asked for a review, added a label. */
export function ActionItem({ action, pullRequest }: ActionItemProps) {
  const description = describe(action, pullRequest);
  if (!description || !action.actor) return null;
  return (
    <TimelineRow icon={description.icon} tone={description.tone}>
      <Avatar user={action.actor} size={20} /> <UserName user={action.actor} /> {description.did}{' '}
      <RelativeTime iso={action.created_at} />
    </TimelineRow>
  );
}
