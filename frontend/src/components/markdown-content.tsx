import { createElement, type HTMLAttributes } from "react";
import ReactMarkdown, {
  type Components,
  type ExtraProps,
} from "react-markdown";
import remarkGfm from "remark-gfm";
import { Typography } from "./ui/typography";

// Keep native Markdown semantics while using the shared text sizes.
function textElement(tag: string) {
  return function MarkdownText(
    props: HTMLAttributes<HTMLElement> & ExtraProps,
  ) {
    const elementProps = { ...props };
    delete elementProps.node;
    return (
      <Typography variant="h5" asChild>
        {createElement(tag, elementProps)}
      </Typography>
    );
  };
}
const components: Components = {
  h1: textElement("h1"),
  h2: textElement("h2"),
  h3: textElement("h3"),
  h4: textElement("h4"),
  h5: textElement("h5"),
  h6: textElement("h6"),
  p: textElement("p"),
  ul: textElement("ul"),
  ol: textElement("ol"),
  li: textElement("li"),
  blockquote: textElement("blockquote"),
  strong: textElement("strong"),
  em: textElement("em"),
  del: textElement("del"),
  code: textElement("code"),
  pre: textElement("pre"),
  th: textElement("th"),
  td: textElement("td"),
};

export default function MarkdownContent({
  children,
  muted = false,
}: {
  children: string;
  muted?: boolean;
}) {
  return (
    <div
      className={`markdown-content min-w-0 break-words ${muted ? "text-muted-foreground" : ""}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
        skipHtml
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
