import type { TimelineItem } from '@/features/conversation/buildTimeline';
import type { PullRequest } from '@/github/types';
import { ActionItem } from './ActionItem';
import { CommentBox } from './CommentBox';
import { CommitsItem } from './CommitsItem';
import { ReviewItem } from './ReviewItem';
import './Timeline.css';

interface TimelineProps {
  pullRequest: PullRequest;
  items: TimelineItem[];
}

/** The conversation, top to bottom: the description first, then each thing that happened. */
export function Timeline({ pullRequest, items }: TimelineProps) {
  const author = pullRequest.user;
  return (
    <div className="timeline">
      <CommentBox
        written={{ kind: 'description', id: pullRequest.number }}
        user={author}
        time={pullRequest.created_at}
        association={pullRequest.author_association}
        byAuthor
        url={pullRequest.html_url}
        body={pullRequest.body}
        html={pullRequest.body_html}
      />
      {items.map(item => {
        switch (item.kind) {
          case 'comment':
            return (
              <CommentBox
                key={item.key}
                written={{ kind: 'comment', id: item.comment.id }}
                user={item.comment.user}
                time={item.comment.created_at}
                association={item.comment.author_association}
                byAuthor={item.comment.user.login === author.login}
                url={item.comment.html_url}
                body={item.comment.body}
                html={item.comment.body_html}
                reactions={item.comment.reactions}
              />
            );
          case 'review':
            return <ReviewItem key={item.key} review={item.review} threads={item.threads} author={author} />;
          case 'commits':
            return <CommitsItem key={item.key} commits={item.commits} />;
          case 'action':
            return <ActionItem key={item.key} action={item.action} pullRequest={pullRequest} />;
        }
      })}
    </div>
  );
}
