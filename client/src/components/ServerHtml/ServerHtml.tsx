import type { CastHtml } from '../../contract/CastHtml';

export type ServerHtmlProps = { html: CastHtml };

export type PlainOrHtmlProps = { text: string | { html: CastHtml } | null };

/** The only place the admin inserts markup the server sent. */
export const ServerHtml = ({ html }: ServerHtmlProps) => (
  <span dangerouslySetInnerHTML={{ __html: html }} />
);

export const PlainOrHtml = ({ text }: PlainOrHtmlProps) => {
  if (text === null) {
    return null;
  }
  return typeof text === 'string' ? <>{text}</> : <ServerHtml html={text.html} />;
};

export default ServerHtml;
