import type { PullRequest, TimelineEvent } from '@/github/types';
import { Avatar } from '../../components/Avatar';
import { UserName } from '../../components/UserName';
import { LabelPill } from './LabelPill';
import { Reviewers } from './Reviewers';
import { SidebarSection } from './SidebarSection';
import './ConversationSidebar.css';

interface ConversationSidebarProps {
  pullRequest: PullRequest;
  /** The timeline, for who has reviewed. Empty while it loads. */
  events: TimelineEvent[];
}

/** The column to the right of the conversation: reviewers, assignees and labels. */
export function ConversationSidebar({ pullRequest, events }: ConversationSidebarProps) {
  return (
    <aside className="conversation-sidebar">
      <SidebarSection title="Reviewers">
        <Reviewers pullRequest={pullRequest} events={events} />
      </SidebarSection>
      <SidebarSection title="Assignees">
        {pullRequest.assignees.length === 0
          ? 'No one assigned'
          : pullRequest.assignees.map(assignee => (
              <div key={assignee.login} className="sidebar-person">
                <Avatar user={assignee} size={20} />
                <UserName user={assignee} />
              </div>
            ))}
      </SidebarSection>
      <SidebarSection title="Labels">
        {pullRequest.labels.length === 0 ? (
          'None yet'
        ) : (
          <div className="sidebar-labels">
            {pullRequest.labels.map(label => (
              <LabelPill key={label.id} label={label} />
            ))}
          </div>
        )}
      </SidebarSection>
    </aside>
  );
}
