import type { Results, Response } from './types'
import { ReplTable } from './ReplTable'

function OutLine({ result }: { result: Results }) {
  return (
    <div className="WySQLRepl-line">
      {result.fields.length > 0 ? (
        <ReplTable result={result} />
      ) : (
        <div className="WySQLRepl-null">
          OK, {result.affectedRows} {result.affectedRows === 1 ? 'row' : 'rows'}{' '}
          affected
        </div>
      )}
    </div>
  )
}

export function ReplResponse({
  response,
  showTime,
}: {
  response: Response
  showTime: boolean
}) {
  let out
  if (response.error) {
    out = <div className="WySQLRepl-line WySQLRepl-error">{response.error}</div>
  } else {
    out = (
      <>
        {response.results?.map((result, i) => (
          <OutLine key={i} result={result} />
        ))}
      </>
    )
  }
  return (
    <>
      <pre className="WySQLRepl-line WySQLRepl-query">{response.query}</pre>
      {response.text && (
        <div className="WySQLRepl-line WySQLRepl-text">{response.text}</div>
      )}
      {out}
      <div className="WySQLRepl-divider">
        <hr />
        {showTime && (
          <div className="WySQLRepl-time">{response.time.toFixed(1)}ms</div>
        )}
      </div>
    </>
  )
}
