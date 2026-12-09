import type { CollationAnswer, CollationSource } from "../../api";
import { Typography } from "../ui/typography";
import { Button } from "../ui/button";

export default function GroundedAnswer({
  answer,
  sources,
  onView,
}: {
  answer: CollationAnswer;
  sources: CollationSource[];
  onView: (source: CollationSource) => void;
}) {
  const sections = [
    { title: "What the files say", claims: answer.facts },
    { title: "Possible connections", claims: answer.assumptions },
  ];
  return (
    <section
      aria-label="Collation answer"
      className="space-y-5 rounded-lg border border-secondary/40 bg-[var(--library-card)] p-4 sm:p-5"
    >
      {!answer.facts.length && !answer.assumptions.length && (
        <Typography variant="h5">
          The selected files do not provide enough evidence to answer this
          question.
        </Typography>
      )}
      {sections
        .filter((section) => section.claims.length)
        .map((section) => (
          <div key={section.title} className="space-y-3">
            <Typography variant="h3">{section.title}</Typography>
            {section.title === "Possible connections" && (
              <Typography variant="h5" muted>
                These are assumptions, not confirmed facts.
              </Typography>
            )}
            {section.claims.map((claim, index) => (
              <div key={index} className="space-y-2">
                <Typography variant="h5">{claim.statement}</Typography>
                {claim.citations.map((citation, citationIndex) => {
                  const source = sources.find(
                    (item) => item.sourceId === citation.sourceId,
                  );
                  return (
                    <div
                      key={citationIndex}
                      className="border-l-2 border-secondary/40 pl-3"
                    >
                      <Typography variant="h5" muted>
                        “{citation.quote}”
                      </Typography>
                      {source && (
                        <Button
                          variant="ghost"
                          className="h-auto max-w-full whitespace-normal px-0 py-1 text-left"
                          onClick={() => onView(source)}
                        >
                          <Typography variant="h5" asChild>
                            <span className="break-words">
                              {source.filename}
                            </span>
                          </Typography>
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ))}
      {answer.omittedUnsupported && (
        <Typography variant="h5" muted>
          Suggestions without matching source evidence were left out.
        </Typography>
      )}
    </section>
  );
}
