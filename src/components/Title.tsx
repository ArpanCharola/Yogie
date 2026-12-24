import { Fragment } from "react";

/** Titles such as "it.only.takes.everything" may break after a dot, never inside a word. */
export function Title({ children }: { children: string }) {
  return children.split(/(?<=\.)(?=\S)/).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}
