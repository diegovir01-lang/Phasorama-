import type { MDXComponents } from "mdx/types";
import type { ComponentPropsWithoutRef } from "react";

/** Typography for MDX content: lessons and legal pages. A lesson's blocks (components/learn/mdx.tsx) are passed per page. */
const components: MDXComponents = {
  h2: (props: ComponentPropsWithoutRef<"h2">) => <h2 className="mt-12 font-display text-2xl font-semibold tracking-tight text-balance" {...props} />,
  h3: (props: ComponentPropsWithoutRef<"h3">) => <h3 className="mt-8 text-lg font-bold" {...props} />,
  p: (props: ComponentPropsWithoutRef<"p">) => <p className="mt-4 leading-relaxed" {...props} />,
  ul: (props: ComponentPropsWithoutRef<"ul">) => <ul className="mt-4 list-disc space-y-2 pl-6 leading-relaxed marker:text-muted" {...props} />,
  ol: (props: ComponentPropsWithoutRef<"ol">) => <ol className="mt-4 list-decimal space-y-2 pl-6 leading-relaxed marker:text-muted" {...props} />,
  a: (props: ComponentPropsWithoutRef<"a">) => <a className="text-primary underline underline-offset-2 hover:no-underline" {...props} />,
  strong: (props: ComponentPropsWithoutRef<"strong">) => <strong className="font-bold" {...props} />,
};

export function useMDXComponents(overrides: MDXComponents = {}): MDXComponents {
  return { ...components, ...overrides };
}
