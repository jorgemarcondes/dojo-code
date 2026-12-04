import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";
import { useMemo } from "react";
import type { Theme } from "../lib/theme";

type Props = {
  value: string;
  onChange: (value: string) => void;
  theme: Theme;
  className?: string;
};

export default function CodeEditor({
  value,
  onChange,
  theme,
  className = "",
}: Props) {
  const extensions = useMemo(
    () => [javascript({ typescript: true, jsx: false })],
    []
  );

  return (
    <div
      className={`overflow-hidden rounded-md border border-slate-300 dark:border-[#2a3441] ${className}`}
    >
      <CodeMirror
        value={value}
        height="100%"
        minHeight="280px"
        theme={theme === "dark" ? oneDark : "light"}
        extensions={extensions}
        basicSetup={{
          lineNumbers: true,
          foldGutter: true,
          highlightActiveLine: true,
          autocompletion: true,
        }}
        onChange={onChange}
        className="h-full text-[0.85rem]"
      />
    </div>
  );
}
