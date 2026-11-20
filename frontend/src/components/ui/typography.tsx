import * as React from "react";
import { VariantProps, cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Slot } from "@radix-ui/react-slot";

const typographyVariants = cva("text-foreground", {
  variants: {
    variant: {
      inherit: "text-inherit",
      h1: "scroll-m-20 max-[360px]:text-lg max-[480px]:text-xl text-2xl md:text-4xl font-bold tracking-tight lg:text-5xl",
      h2: "scroll-m-20 max-[360px]:text-md max-[480px]:text-lg border-b pb-2 text-2xl md:text-3xl tracking-tight first:mt-0",
      h3: "scroll-m-20 max-[360px]:text-sm max-[480px]:text-md text-xl md:text-2xl tracking-tight",
      h4: "scroll-m-20 max-[360px]:text-xs max-[480px]:text-sm text-lg md:text-xl tracking-tight",
      h5: "scroll-m-20 max-[360px]:text-[0.5rem] max-[480px]:text-xs text-base md:text-lg tracking-tight",
      h6: "scroll-m-20 max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] text-sm md:text-base tracking-tight",
      p: "max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] leading-7 [&:not(:first-child)]:mt-6 text-sm md:text-base",
      blockquote:
        "max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] mt-6 border-l-2 pl-6 italic",
      ul: "max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] my-6 ml-6 list-disc [&>li]:mt-2",
      inlineCode:
        "max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-sm font",
      lead: "max-[360px]:text-sm max-[480px]:text-md  text-xl text-muted-foreground",
      largeText: "max-[360px]:text-xs max-[480px]:text-sm text-lg font",
      smallText:
        "max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] text-sm font-medium leading-none",
      mutedText:
        "max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] text-sm text-muted-foreground",
    },
  },
  defaultVariants: {
    variant: "p",
  },
});

type VariantPropType = VariantProps<typeof typographyVariants>;

const variantElementMap: Record<
  NonNullable<VariantPropType["variant"]>,
  string
> = {
  h1: "h1",
  inherit: "span",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  h5: "h5",
  h6: "h6",
  p: "p",
  blockquote: "blockquote",
  inlineCode: "code",
  largeText: "div",
  smallText: "small",
  lead: "p",
  mutedText: "p",
  ul: "ul",
};

type TypographyElement = keyof React.JSX.IntrinsicElements;
type TypographyOwnProps = VariantProps<typeof typographyVariants> & {
  asChild?: boolean;
  as?: TypographyElement;
  className?: string;
};

export type TypographyProps<Element extends TypographyElement = "div"> =
  Omit<TypographyOwnProps, "as"> & { as?: Element } &
  Omit<React.ComponentPropsWithoutRef<Element>, keyof TypographyOwnProps>;

type TypographyComponent = {
  <Element extends TypographyElement = "div">(
    props: TypographyProps<Element> & { ref?: React.Ref<React.ComponentRef<Element>> },
  ): React.ReactElement | null;
  displayName?: string;
};

const Typography = React.forwardRef<HTMLElement, TypographyOwnProps & React.HTMLAttributes<HTMLElement>>(
  ({ className, variant, as, asChild, ...props }, ref) => {
    const Comp = (asChild
      ? Slot
      : (as ?? (variant ? variantElementMap[variant] : undefined) ?? "div")) as React.ElementType;
    return React.createElement(Comp, {
      className: cn(typographyVariants({ variant, className })),
      ref,
      ...props,
    });
  },
) as TypographyComponent;

Typography.displayName = "Typography";

export { Typography, typographyVariants };
