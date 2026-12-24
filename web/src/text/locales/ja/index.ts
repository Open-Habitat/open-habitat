// Every catalog module of this language, loaded as one chunk when it is
// chosen (i18n/index.ts loadLanguage).
import.meta.glob("./*.{ts,tsx}", { eager: true });
