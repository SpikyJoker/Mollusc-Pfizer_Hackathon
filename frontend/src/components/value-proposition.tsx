import React, { useEffect, useRef } from "react";
import { Typography } from "./ui/typography";

const ValueProposition: React.FC = () => {
  const svgRef = useRef<SVGSVGElement>(null);
  const line1Ref = useRef<SVGLineElement>(null);
  const line2Ref = useRef<SVGLineElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const updateLines = () => {
    const svg = svgRef.current;
    const container = containerRef.current;

    if (!svg || !container) return;

    const containerRect = container.getBoundingClientRect();

    const spanElements = container.querySelectorAll(".connect-dots");
    const spanCenters = Array.from(spanElements).map((span) => {
      const spanRect = span.getBoundingClientRect();
      return {
        x: spanRect.left - containerRect.left + spanRect.width / 2,
        y: spanRect.top - containerRect.top + spanRect.height / 2,
      };
    });

    if (spanCenters.length >= 3) {
      const [span1, span2, span3] = spanCenters;

      if (line1Ref.current) {
        line1Ref.current.setAttribute("x1", span2.x.toString());
        line1Ref.current.setAttribute("y1", span2.y.toString());
        line1Ref.current.setAttribute("x2", span1.x.toString());
        line1Ref.current.setAttribute("y2", span1.y.toString());
      }

      if (line2Ref.current) {
        line2Ref.current.setAttribute("x1", span2.x.toString());
        line2Ref.current.setAttribute("y1", span2.y.toString());
        line2Ref.current.setAttribute("x2", span3.x.toString());
        line2Ref.current.setAttribute("y2", span3.y.toString());
      }
    }
  };

  useEffect(() => {
    updateLines();
    const handleResize = () => updateLines();

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <section
      id="value-proposition"
      ref={containerRef}
      className="relative flex flex-col items-center justify-center w-full min-h-[400px] bg-gray-100 dark:bg-background-lighter p-8"
    >
      <Typography variant={"h2"} className="mt-4! mr-auto">
        Why choose us?
      </Typography>
      <svg
        ref={svgRef}
        className="absolute z-0 text-accent w-full h-full pointer-events-none max-[400px]:hidden"
        // Below 300px the svg is hidden to prevent overflow and ensure the text is still visible
      >
        <line
          ref={line1Ref}
          stroke="currentColor"
          strokeWidth="2"
          className="opacity-50"
        />
        <line
          ref={line2Ref}
          stroke="currentColor"
          strokeWidth="2"
          className="opacity-50"
        />
      </svg>

      <div className="relative grid max-[400px]:grid-cols-1 grid-cols-[1fr_min-content] p-8 sm:p-2 grid-rows-3 md:grid-cols-2 gap-4 md:gap-16 items-center text-accent w-fit">
        <div className="flex items-center justify-end">
          <div className="border rounded-lg p-4 text-center relative w-64">
            We save you lots of money.
          </div>
        </div>
        <span className="connect-dots bg-gray-300 text-black rounded-full w-8 h-8 flex items-center justify-center max-[400px]:hidden">
          1
        </span>

        <div className="flex items-center justify-end  md:mr-auto">
          <div className="border rounded-lg p-4 text-center relative w-64">
            We save you the hassle of contractors.
          </div>
        </div>
        <span className="connect-dots md:col-start-1 md:row-start-2 bg-gray-300 text-black rounded-full w-8 h-8 flex items-center justify-center md:ml-auto max-[400px]:hidden">
          2
        </span>
        <div className="flex items-center justify-end">
          <div className="border rounded-lg p-4 text-center relative w-64">
            We help you navigate tough decisions.
          </div>
        </div>
        <span className="connect-dots bg-gray-300 text-black rounded-full w-8 h-8 flex items-center justify-center max-[400px]:hidden">
          3
        </span>
      </div>
    </section>
  );
};

export default ValueProposition;
