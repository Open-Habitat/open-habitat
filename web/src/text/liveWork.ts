import { catalog } from "../i18n";

export const liveWorkText = catalog(
  {
    thinking: "Ajattelee…",
    thought: (sentence: string) => `Ajattelee · ${sentence}`,
    command: (command: string) => `$ ${command}`,
    silence: (duration: string) => `ei tulostetta ${duration}`,
  },
  {
    thinking: "Thinking…",
    thought: (sentence: string) => `Thinking · ${sentence}`,
    command: (command: string) => `$ ${command}`,
    silence: (duration: string) => `no output ${duration}`,
  },
);
