import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Slot } from "@radix-ui/react-slot";

const typographyVariants = cva("text-inherit", {
  variants: {
    variant: {
      inherit: "text-inherit",
      h1: "scroll-m-20 max-[360px]:text-lg max-[480px]:text-xl text-2xl md:text-4xl font-bold tracking-tight lg:text-5xl",
      h2: "scroll-m-20 max-[360px]:text-md max-[480px]:text-lg border-b pb-2 text-2xl md:text-3xl tracking-tight first:mt-0",
      h3: "scroll-m-20 max-[360px]:text-sm max-[480px]:text-md text-xl md:text-2xl tracking-tight",
      h4: "scroll-m-20 max-[360px]:text-xs max-[480px]:text-sm text-lg md:text-xl tracking-tight",
      h5: "scroll-m-20 max-[360px]:text-[0.5rem] max-[480px]:text-xs text-base md:text-lg tracking-tight",
      h6: "scroll-m-20 max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] text-sm md:text-base tracking-tight",
      p: "max-[360px]:text-[0.5rem] max-[480px]:text-[0.8rem] leading-7 [&:not(:first-child)]:mt-6 text-sm md:text-base",
      blockquote:
        "max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] mt-6 border-l-2 pl-6 italic",
      ul: "max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] my-6 ml-6 list-disc [&>li]:mt-2",
      inlineCode:
        "max-[360px]:text-[0.3rem] max-[480px]:text-[0.5rem] relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-sm font",
      lead: "max-[360px]:text-sm max-[480px]:text-md  text-xl",
      largeText: "max-[360px]:text-xs max-[480px]:text-sm text-lg font",
      smallText:
        "max-[360px]:text-[0.5rem] max-[480px]:text-[0.5rem] text-sm font-medium leading-none",
    },
    muted: {
      true: "text-muted-foreground",
      false: null,
    },
  },
  defaultVariants: { variant: "p", muted: false },
});

const variantElementMap = {
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  h5: "h5",
  h6: "h6",
  p: "p",
  blockquote: "blockquote",
  inlineCode: "code",
  lead: "p",
  largeText: "div",
  smallText: "small",
  ul: "ul",
} as const;

type TypographyVariant = keyof typeof variantElementMap;
type TypographyOwnProps<Variant extends TypographyVariant = TypographyVariant> =
  {
    variant?: Variant;
    muted?: boolean;
    asChild?: boolean;
    className?: string;
  };

export type TypographyProps<Variant extends TypographyVariant = "p"> =
  TypographyOwnProps<Variant> &
    Omit<
      React.ComponentPropsWithoutRef<(typeof variantElementMap)[Variant]>,
      keyof TypographyOwnProps
    >;

type TypographyComponent = {
  <Variant extends TypographyVariant = "p">(
    props: TypographyProps<Variant> & {
      ref?: React.Ref<React.ComponentRef<(typeof variantElementMap)[Variant]>>;
    },
  ): React.ReactElement | null;
  displayName?: string;
};

const Typography = React.forwardRef<
  HTMLElement,
  TypographyOwnProps & React.HTMLAttributes<HTMLElement>
>(({ className, variant = "p", muted = false, asChild, ...props }, ref) => {
  const Comp = (
    asChild ? Slot : variantElementMap[variant]
  ) as React.ElementType;
  return React.createElement(Comp, {
    className: cn(typographyVariants({ variant, muted, className })),
    ref,
    ...props,
  });
}) as TypographyComponent;

Typography.displayName = "Typography";
export { Typography, typographyVariants };
