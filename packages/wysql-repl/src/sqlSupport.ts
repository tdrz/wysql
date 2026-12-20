import {
  MySQL,
  SQLConfig,
  keywordCompletionSource,
  schemaCompletionSource,
} from '@codemirror/lang-sql'
import { LanguageSupport } from '@codemirror/language'

// A version of `sql()` from `@codemirror/lang-sql` with the MySQL dialect
// as default, and with completion of keywords and of the tables and columns
// of the database.
export function makeSqlExt(config: SQLConfig = {}) {
  const lang = config.dialect || MySQL
  return new LanguageSupport(lang.language, [
    config.schema
      ? lang.language.data.of({
          autocomplete: schemaCompletionSource(config),
        })
      : [],
    lang.language.data.of({
      autocomplete: keywordCompletionSource(lang, !!config.upperCaseKeywords),
    }),
  ])
}
